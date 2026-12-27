"""Owner-operated federation over existing scoped NARA APIs."""
import concurrent.futures
import hashlib
import http.client
import ipaddress
import json
import re
import secrets
import socket
import ssl
import threading
import time
from urllib.parse import urlsplit

from . import notifications
from .config import PROTOCOLS, eligible, require, subscription_profile
from .updates import panel_version


def address(url):
    require(isinstance(url,str) and len(url)<=512 and url.isascii() and not re.search(r'[\s\\?#@]',url),
            "Enter a public HTTPS panel URL including the panel path")
    u=urlsplit(url)
    require(u.scheme=="https" and u.hostname and not u.username and u.port!=0
            and re.fullmatch(r"/[A-Za-z0-9_./~-]*|",u.path) and ".." not in u.path, "Invalid panel URL")
    return u


def connect(host,port,timeout):
    # Resolve once and connect to that exact public address. Never follow redirects.
    records=socket.getaddrinfo(host,port,type=socket.SOCK_STREAM)
    for _,_,_,_,sockaddr in records:
        ip=ipaddress.ip_address(sockaddr[0])
        require(ip.is_global and not ip.is_multicast and not ip.is_reserved and
                not getattr(ip,"ipv4_mapped",None) and not getattr(ip,"sixtofour",None) and
                (ip.version==4 or ip in ipaddress.ip_network("2000::/3")),
                "Only public node addresses are permitted")
    return socket.create_connection((records[0][4][0],port),timeout)


def call(node,path,body=None,method=None):
    u=address(node["url"])
    timeout=18 if body is not None else 6
    conn=http.client.HTTPSConnection(u.hostname,u.port or 443,timeout=timeout,context=ssl.create_default_context())
    conn._create_connection=lambda pair,timeout,*args:connect(*pair,timeout)
    try:
        conn.request(method or ("GET" if body is None else "POST"),u.path.rstrip("/")+"/api/v1/"+path,
                     json.dumps(body).encode() if body is not None else None,
                     {"Authorization":"Bearer "+node["key"],"Content-Type":"application/json","Connection":"close"})
        with conn.getresponse() as response:
            require(response.status in (200,201,202), "Node returned HTTP %d. Check scope, revision and node state."%response.status)
            raw=response.read(2**21+1)
        require(len(raw)<=2**21,"Node response too large")
        value=json.loads(raw)
        require(isinstance(value,dict), "Unexpected node response")
        return value
    except (OSError,http.client.HTTPException,json.JSONDecodeError,UnicodeError,RecursionError):
        raise ValueError("Node connection failed. Check remote state before retrying a write.") from None
    finally:
        conn.close()


def identity(value):
    require(isinstance(value,str) and re.fullmatch(r"[A-Za-z0-9_-]{1,128}",value),"Invalid identifier")
    return value


def selected(nodes,key):
    require(isinstance(key,str) and key in nodes, "Unknown server")
    return nodes[key]


def summary(node):
    start=time.monotonic()
    try:
        status=call(node,"status")
        core=status["data"]["core"]
        stats=call(node,"stats")["data"]
        usage=sum(int(t["upload"])+int(t["download"]) for t in stats["totals"].values())
        count=call(node,"clients?limit=1")["pagination"]["total"]
        return dict(at=time.time(),online=True,running=bool(core["running"]),panel=status["data"]["panel_version"],
                    core=str(core["version"])[:90],clients=int(count),usage=usage,revision=status["revision"],
                    latency=round((time.monotonic()-start)*1000),cpu=stats["metrics"].get("cpu_percent"))
    except (ValueError,KeyError,TypeError,AttributeError,OverflowError):
        return dict(at=time.time(),online=False,running=False)


def refresh(store,nodes):
    previous=store.get("fleet_status",{})
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        rows=dict(zip(nodes,pool.map(summary,nodes.values())))
    for key,row in rows.items():
        old=previous.get(key,{})
        row["history"]=(old.get("history",[])+[row.get("latency") if row["running"] else None])[-24:]
        if row["online"]:
            row["last_seen"]=row["at"]
        else:
            row["last_seen"]=old.get("last_seen")
        if old and old["running"]!=row["running"]:
            notifications.emit(store,"resource_recovery" if row["running"] else "resource_alert","Fleet · "+nodes[key]["name"])
    store.set("fleet_status",rows)
    return rows


def overview(store):
    nodes=store.get("fleet",{})
    status=store.get("fleet_status",{})
    return dict(nodes=[dict(id=k,name=v["name"],url=v["url"],status=status.get(k,{})) for k,v in nodes.items()],
                links=[{k:v for k,v in l.items() if k!="hash"} for l in store.get("fleet_links",[])],
                rollout=store.get("fleet_rollout",{}))


def catalog(node,offset=0):
    require(type(offset) is int and 0<=offset<=1000000,"Invalid page")
    users=call(node,"clients?limit=100&offset="+str(offset))
    listeners=call(node,"inbounds?limit=250")["data"]
    return dict(clients=[dict(id=identity(c["id"]),name=str(c["name"]),enabled=c["enabled"]) for c in users["data"]],
                more=users["pagination"]["total"]>offset+100,
                inbounds=[dict(id=identity(i["id"]),tag=str(i["tag"])) for i in listeners
                          if i.get("enabled",True) and i.get("mode")!="native"])


def transfer(store,nodes,data):
    source=selected(nodes,data.get("source"))
    dest=selected(nodes,data.get("destination"))
    require(source!=dest,"Choose two different servers")
    path="clients/"+identity(data.get("client"))
    item=call(source,path)
    client=item["data"]
    require(client.get("enabled") and not client.get("reset_days"),"Choose an enabled client without recurring quota resets")
    require(eligible(client,call(source,"stats")["data"]["totals"]),"Client is expired or exhausted")
    target=call(dest,"inbounds?limit=250")
    inbound=identity(data.get("inbound"))
    require(any(i["id"]==inbound and i.get("enabled",True) and i.get("mode")!="native" for i in target["data"]),
            "Choose an enabled managed inbound")
    record={k:client[k] for k in ("name","tags","note","quota_bytes","expires_at") if k in client}
    if not client.get("activated_at"):
        record["activation_days"]=client.get("activation_days",0)
    # No credentials are copied. Stage disabled before stopping service at the source.
    staged=call(dest,"clients",dict(record,enabled=False,inbound_ids=[inbound],revision=target["revision"]))
    target_path="clients/"+identity(staged["data"]["id"])
    store.audit("Transfer prepared · "+data["source"]+" → "+data["destination"]+" · "+target_path)
    try:
        stopped=call(source,path,dict(revision=item["revision"],enabled=False),"PATCH")
        quota=client["quota_bytes"]
        if quota:
            totals=call(source,"stats")["data"]["totals"].get(client["id"],{})
            quota-=sum(int(totals.get(k,0)) for k in ("upload","download"))
            require(quota>0,"Quota exhausted")
        update=dict(revision=staged["revision"],enabled=True,quota_bytes=quota)
        if stopped["data"].get("activated_at"):
            update.update(activation_days=0,expires_at=stopped["data"]["expires_at"])
        call(dest,target_path,update,"PATCH")
    except Exception:
        store.audit("Transfer interrupted · verify both nodes · "+target_path)
        raise ValueError("Transfer interrupted. Check both accounts before resuming. Destination "+target_path) from None
    return {"id":staged["data"]["id"]}


def profile(nodes,members,mode,ident,health=None):
    def fetch(member):
        node=selected(nodes,member["node"])
        value=call(node,"clients/"+identity(member["client"])+"/profile")["data"]
        choices=[o for o in value["outbounds"] if o.get("type") in PROTOCOLS and o.get("server")]
        require(choices,"No compatible active profile")
        return choices[0]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results=[pool.submit(fetch,m) for m in members]
        out=[]
        for index,future in enumerate(results,1):
            try:
                row=future.result()
            except (KeyError,ValueError,TypeError,AttributeError):
                continue
            out.append(dict(row,tag="node-"+str(index)))
    require(out,"No active servers")
    if mode=="load":
        # The selector default is recalculated per refresh. Never rewrite a live connection.
        def load(item):
            key=members[int(item["tag"].split("-")[1])-1]["node"]
            sample=(health or {}).get(key,{})
            stale=not sample.get("running") or time.time()-sample.get("at",0)>600
            return (stale, sample.get("cpu") if isinstance(sample.get("cpu"),(int,float)) else 101,
                    sample.get("clients",0))
        out.sort(key=load)
    if mode=="balanced":
        secrets.SystemRandom().shuffle(out)
    result=subscription_profile(out,"fleet-"+ident)
    if mode=="latency":
        group=result["outbounds"][0]
        group.pop("default",None)
        group.update(type="urltest",url="https://www.gstatic.com/generate_204",interval="5m",tolerance=50)
    return result


def subscription(store,token):
    digest=hashlib.sha256(token.encode()).hexdigest()
    link=next((row for row in store.get("fleet_links",[]) if secrets.compare_digest(row["hash"],digest)),None)
    require(link,"Link not available")
    require(store.fleet_downloads.acquire(False),"Busy")
    try:
        return profile(store.get("fleet",{}),link["members"],link["mode"],link["id"],store.get("fleet_status",{}))
    finally:
        store.fleet_downloads.release()


def tick(store,nodes,job):
    key=job["remaining"][0]
    node=nodes[key]
    version=job["version"]
    try:
        if job["phase"]=="queued":
            current=call(node,"status")["data"]
            require(panel_version(current["panel_version"])<panel_version(version),"Version is not newer")
            # Persist intent before sending. A lost response must never repeat the request.
            job.update(phase="waiting",started=time.time())
            store.set("fleet_rollout",job)
            call(node,"panel/update",{"version":version})
        else:
            require(time.time()-job["started"]<900,"Upgrade timed out")
            try:
                current=call(node,"status")["data"]
            except ValueError:
                return
            if current["panel_version"]==version and current["core"]["running"]:
                job["completed"].append(job["remaining"].pop(0))
                job["phase"]="queued" if job["remaining"] else "done"
        store.set("fleet_rollout",job)
    except Exception:
        job["phase"]="halted"
        store.set("fleet_rollout",job)
        store.audit("Fleet update halted · verify "+key+" before retrying")


def worker(store,runtime):
    last=None
    while not runtime.shutdown.wait(15):
        try:
            with store.workspace_activity() as allowed:
                if not allowed or not store.fleet_lock.acquire(False):
                    continue
                try:
                    nodes=store.get("fleet",{})
                    job=store.get("fleet_rollout",{})
                    if job.get("phase") in ("queued","waiting"):
                        tick(store,nodes,job)
                    if nodes and (last is None or time.monotonic()-last>=300):
                        refresh(store,nodes)
                        last=time.monotonic()
                finally:
                    store.fleet_lock.release()
        except Exception:
            if runtime.shutdown.wait(30):
                return


def action(store,data):
    op=data.get("action")
    nodes=store.get("fleet",{})
    links=store.get("fleet_links",[])
    job=store.get("fleet_rollout",{})
    key=data.get("id")
    if op=="refresh":
        refresh(store,nodes)
        return overview(store)
    if op=="catalog":
        return catalog(selected(nodes,key),data.get("offset",0))
    if op=="cancel":
        require(job.get("phase") in ("queued","waiting"),"No active rollout")
        job["phase"]="cancelled"
        store.set("fleet_rollout",job)
        return {"ok":True}
    require(job.get("phase") not in ("queued","waiting") or op=="revoke","Wait for the rolling update or cancel remaining servers")
    if op=="add":
        name,url,token=data.get("name"),data.get("url"),data.get("key")
        require(isinstance(name,str) and 1<=len(name.strip())<=50 and len(nodes)<16,"Choose a name (16 servers maximum)")
        address(url)
        require(all(n["url"]!=url.rstrip("/") and n["name"]!=name.strip() for n in nodes.values()),"Server already registered")
        require(isinstance(token,str) and re.fullmatch("nara_[A-Za-z0-9_-]{43}",token),"Invalid API key")
        key=secrets.token_hex(10)
        nodes[key]=dict(name=name.strip(),url=url.rstrip("/"),key=token)
        row=summary(nodes[key])
        require(row["online"],"Could not verify server. Check HTTPS, panel path and read permission.")
        store.set("fleet",nodes)
        row["last_seen"]=row["at"]
        store.set("fleet_status",{**store.get("fleet_status",{}),key:row})
    elif op=="remove":
        selected(nodes,key)
        require(not any(m["node"]==key for link in links for m in link["members"]),"Revoke dependent subscriptions first")
        del nodes[key]
        store.set("fleet",nodes)
        store.set("fleet_status",{k:v for k,v in store.get("fleet_status",{}).items() if k in nodes})
    elif op=="rotate":
        node=selected(nodes,key)
        token=data.get("key")
        require(isinstance(token,str) and re.fullmatch("nara_[A-Za-z0-9_-]{43}",token),"Invalid API key")
        node["key"]=token
        require(summary(node)["online"],"Check API key")
        store.set("fleet",nodes)
    elif op=="move":
        return transfer(store,nodes,data)
    elif op=="update":
        ids=data.get("nodes")
        version=data.get("version")
        require(panel_version(version) and isinstance(ids,list) and ids and all(isinstance(k,str) and k in nodes for k in ids)
                and len(set(ids))==len(ids),"Choose a stable version and servers")
        store.set("fleet_rollout",dict(phase="queued",version=version,remaining=ids,completed=[]))
    elif op=="link":
        members,mode=data.get("members"),data.get("mode")
        require(isinstance(members,list) and 2<=len(members)<=8 and len(links)<100 and mode in ("manual","balanced","latency","load"),
                "Choose 2–8 servers and a policy")
        require(all(isinstance(m,dict) and set(m)=={"node","client"} and selected(nodes,m["node"]) and identity(m["client"])
                    for m in members) and len({m["node"] for m in members})==len(members),"Select distinct servers")
        key=secrets.token_hex(10)
        require(len(profile(nodes,members,mode,key)["outbounds"])==len(members)+2,"Verify all selected profiles and secrets:read permission")
        token=secrets.token_urlsafe(32)
        links.append(dict(id=key,members=members,mode=mode,hash=hashlib.sha256(token.encode()).hexdigest()))
        store.set("fleet_links",links)
        return dict(token=token)
    elif op=="revoke":
        require(any(l["id"]==key for l in links),"Unknown subscription")
        store.set("fleet_links",[l for l in links if l["id"]!=key])
    else:
        raise ValueError("Unknown fleet operation")
    return {"ok":True}
