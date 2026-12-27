"""Opt-in portable snapshots and destination checks. No network I/O under the core lock."""
import configparser
import datetime as dt
import json
from pathlib import Path
import shutil
import subprocess
import time

from . import history, notifications, portable, probes, timezones
from .config import require, integer

DEFAULT = dict(schedule="off", hour=3, weekday=0, keep=7, remote=False, days=30,
               monitor=False, interval=60, threshold=3, timeout=8, targets=[], version=0)
REMOTE = Path("/etc/nara-backup.conf")



def remote_type():
    """Only the server operator can configure the encrypted off-site destination."""
    try:
        if not shutil.which("rclone") or REMOTE.is_symlink() or not REMOTE.is_file():
            return ""
        info = REMOTE.stat()
        if info.st_uid != 0 or info.st_mode & 0o027:
            return ""
        config = configparser.ConfigParser(interpolation=None)
        config.read(REMOTE)
        target = config["nara"]
        name, separator, _ = target["remote"].partition(":")
        if not separator or not name:
            return ""
        backend = config[name]
        if target["type"] != "crypt" or not target.get("password"):
            return ""
        if backend["type"] == "s3" or backend["type"] == "sftp" and backend.get("known_hosts_file"):
            return backend["type"]
    except (KeyError, OSError, configparser.Error, UnicodeError):
        pass
    return ""


def settings(store):
    return {**DEFAULT, **store.get("operations", {})}


def tags(model):
    return {"direct"} | {r["config"]["tag"] for k in ("outbounds","endpoints") for r in model.get(k,[])
                         if r.get("enabled",True) and r.get("config",{}).get("tag")}


def slot(policy, now, zone):
    if policy["schedule"] == "off":
        return ""
    local = dt.datetime.fromtimestamp(now,timezones.zone(zone))
    day = local.date() - dt.timedelta(days=int(local.hour < policy["hour"]))
    if policy["schedule"] == "weekly":
        day -= dt.timedelta(days=(day.weekday()-policy["weekday"])%7)
    return day.isoformat()


def save(store, data):
    require(isinstance(data,dict) and data.keys() == DEFAULT.keys(), "Invalid operations settings")
    old = settings(store)
    require(type(data["version"]) is int and old["version"] == data["version"], "Settings changed. Refresh the page.")
    require(data["schedule"] in ("off","daily","weekly"), "Choose a backup schedule")
    for name,low,high in (("hour",0,23),("weekday",0,6),("keep",1,90),("days",0,365),
                          ("interval",5,1440),("threshold",1,10),("timeout",2,15)):
        integer(data[name],low,high,name)
    require(type(data["monitor"]) is bool and type(data["remote"]) is bool, "Invalid switch")
    require(not data["remote"] or old["remote"] or remote_type(), "Configure an encrypted rclone destination on the server first")
    state = store.get("state")
    targets = data["targets"]
    require(isinstance(targets,list) and len(targets)<=24 and all(isinstance(t,str) for t in targets)
            and len(set(targets))==len(targets) and (targets == old["targets"] or set(targets)<=tags(state)), "Select up to 24 enabled destinations")
    require(targets or not data["monitor"], "Select a destination to monitor")
    value = {**data,"version":old["version"]+1}
    with store.connect() as db:
        db.execute("BEGIN IMMEDIATE")
        if any(old[k]!=data[k] for k in ("schedule","hour","weekday")):
            db.execute("INSERT OR REPLACE INTO kv VALUES('backup_slot',?)",
                       (json.dumps(slot(value,time.time(),timezones.name(state))),))
        if any(old[k]!=data[k] for k in ("monitor","targets","interval","threshold","timeout")):
            db.execute("DELETE FROM kv WHERE key='health'")
        db.execute("INSERT OR REPLACE INTO kv VALUES('operations',?)",(json.dumps(value),))
        history.record(db,state["revision"],[{"section":"operations","action":"edit",
                       "fields":history.details(old,data)}],data["days"])
    store.audit("Backup, monitoring and change history settings saved")


def files(store):
    base = store.directory/"backups"
    folder = base/"scheduled"
    if base.is_symlink() or folder.is_symlink():
        return []
    return sorted([p for p in folder.glob("nara-*.json") if portable.NAME.fullmatch(p.name)
                   and not p.is_symlink() and p.is_file()],reverse=True)


def download(store, name):
    path = next((p for p in files(store) if p.name == name), None)
    require(path and path.stat().st_size<=portable.MAX_BYTES, "Backup unavailable")
    return {"filename":path.name,"backup":json.loads(path.read_text())}


def overview(store):
    return {"settings":settings(store),"remote_type":remote_type(),"last":store.get("backup_result"),
            "health":store.get("health",{}), "files":[{"name":p.name,"size":p.stat().st_size,
            "at":p.stat().st_mtime} for p in files(store)[:90]]}


def backup(store, runtime, policy, scheduled_slot=""):
    status = {"at":time.time(),"local":False,"remote":False,"requested":policy["remote"]}
    try:
        with runtime.lock:
            if runtime.running:
                runtime.collect()
            snapshot=portable.snapshot(store,scheduled=True,keep=policy["keep"])
            status.update(local=True,name=snapshot["filename"])
            if scheduled_slot:
                store.set("backup_slot",scheduled_slot)
        if policy["remote"]:
            require(remote_type(), "Remote unavailable")
            subprocess.run(["rclone","copyto","--config",str(REMOTE),"--retries","2","--immutable",
                            snapshot["path"],"nara:"+snapshot["filename"]],check=True,timeout=120,
                           stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            status["remote"]=True
        store.audit("Scheduled backup completed")
    except Exception:
        # Core statistics, disk and provider errors may contain secrets.
        message="Remote copy failed. Local backup retained." if status["local"] else "Scheduled backup failed."
        store.audit(message)
        notifications.emit(store,"backup_failed",message,"scheduled-backup")
    store.set("backup_result",status)
    return status


def monitor(store, runtime, policy, now):
    health = store.get("health",{})
    if not policy["monitor"] or now < health.get("at",0)+policy["interval"]*60:
        return
    with runtime.lock:
        if not runtime.running or not runtime.active:
            return
        revision = runtime.active["revision"]
        available = tags(runtime.active)
    rows = {}
    for tag in policy["targets"]:
        if runtime.shutdown.is_set() or settings(store)["version"]!=policy["version"]:
            return
        previous=health.get("rows",{}).get(tag,{})
        if tag not in available:
            rows[tag]={"status":"inactive","checked_at":now}
            continue
        try:
            result=probes.check(runtime,dict(revision=revision,tag=tag,timeout=policy["timeout"]))
        except ValueError:
            return
        # An HTTPS response proves connectivity even when the provider rate-limits IP lookup.
        reachable="latency_ms" in result
        failures=0 if reachable else previous.get("failures",0)+1
        status="up" if reachable else "down" if failures>=policy["threshold"] else "retry"
        samples=previous.get("samples",[])[-23:]+[result.get("latency_ms")]
        rows[tag]={**result,"status":status,"failures":failures,"samples":samples}
    with runtime.lock:
        if not runtime.running or not runtime.active or runtime.active["revision"]!=revision or settings(store)["version"]!=policy["version"]:
            return
        store.set("health",{"at":time.time(),"rows":rows})
        for tag,row in rows.items():
            old=health.get("rows",{}).get(tag,{}).get("status")
            if row["status"]=="down" and old!="down" or row["status"]=="up" and old=="down":
                event="destination_"+row["status"]
                notifications.emit(store,event,"Destination "+tag+" · "+row["status"])


def worker(store, runtime, job):
    last_prune = retry = 0
    while not runtime.shutdown.wait(15):
        try:
            with store.workspace_activity() as allowed:
                if not allowed:
                    continue
                policy=settings(store)
                now=time.time()
                if job=="monitor":
                    monitor(store,runtime,policy,now)
                    continue
                if now>=last_prune+3600:
                    with store.connect() as db:
                        history.prune(db,policy["days"],now)
                    last_prune=now
                if policy["schedule"]=="off" or now<retry:
                    continue
                current=slot(policy,now,timezones.name(store.get("state")))
                if current>store.get("backup_slot","") and store.backup_lock.acquire(False):
                    try:
                        if settings(store)==policy:
                            backup(store,runtime,policy,current)
                            retry=now+900
                    finally:
                        store.backup_lock.release()
        except Exception:
            # The next tick must still run after transient disk or core failures.
            if runtime.shutdown.wait(60):
                return
