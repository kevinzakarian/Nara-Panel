"""Bounded connectivity tests, with tagged HTTPS over the private probe listener."""
import base64
import http.client
import ipaddress
import json
import re
import socket
import ssl
import subprocess
import time

from . import probes
from .config import require


def hostname(value):
    require(isinstance(value,str) and 0<len(value)<=253 and
            all(re.fullmatch(r"[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?",p) for p in value.split(".")),
            "Enter a hostname or IPv4 address")
    return value


def public_ip(name):
    rows=socket.getaddrinfo(hostname(name),None,socket.AF_INET,socket.SOCK_STREAM)
    ips=[ipaddress.ip_address(row[4][0]) for row in rows]
    require(ips and all(i.is_global and not i.is_multicast and not i.is_reserved for i in ips),
            "Only public IPv4 targets are supported")
    return str(ips[0])


def command(args,timeout=10):
    try:
        proc=subprocess.run(args,stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=timeout,
                            env={"LC_ALL":"C","PATH":"/usr/sbin:/usr/bin:/sbin:/bin"})
    except FileNotFoundError:
        raise ValueError("Install iputils-ping, traceroute and dnsutils on the server") from None
    return proc.returncode==0,(proc.stdout or proc.stderr).strip()[:4000]


def direct(tool,data):
    if tool=="leak":
        ok,answer=command(["dig","+time=3","+tries=1","+short","TXT","o-o.myaddr.l.google.com."])
        require(ok and answer,"Resolver identity unavailable")
        result={"system_resolver_observation":answer,"scope":"Server DNS only. Compare with your intended resolver."}
        if data.get("expected"):
            expected=str(ipaddress.ip_address(data["expected"]))
            observed=[line.strip('"') for line in answer.splitlines()]
            result["expected_resolver"]=expected
            result["comparison"]="match" if expected in observed else "different or hidden resolver"
        return result
    ip=public_ip(data.get("host"))
    if tool=="tcp":
        port=data.get("port")
        require(type(port) is int and 1<=port<=65535,"Choose a valid TCP port")
        start=time.monotonic()
        with socket.create_connection((ip,port),5):
            return {"address":ip,"port":port,"connect_ms":round((time.monotonic()-start)*1000)}
    if tool=="http":
        host=hostname(data.get("host"))
        conn=http.client.HTTPSConnection(host,timeout=6,context=ssl.create_default_context())
        conn._create_connection=lambda pair,timeout,*a:socket.create_connection((ip,443),timeout)
        try:
            conn.request("HEAD","/")
            with conn.getresponse() as response:
                return {"address":ip,"https_status":response.status}
        finally:
            conn.close()
    if tool=="mtu":
        low,high=575,1500
        while low<high:
            size=(low+high+1)//2
            ok,_=command(["ping","-4","-n","-c","1","-W","1","-M","do","-s",str(size-28),ip],3)
            if ok:low=size
            else:high=size-1
        require(low>=576,"No echo response. ICMP may be blocked.")
        return {"address":ip,"largest_confirmed_ipv4_packet":low,"test_ceiling":1500}
    args={"ping":["ping","-4","-n","-c","3","-W","2"],
          "trace":["traceroute","-4","-n","-m","16","-q","1","-w","1"]}
    require(tool in args,"Unknown tool")
    ok,output=command(args[tool]+[ip],20)
    return {"ok":ok,"output":output}


def request(runtime,tag,host,path,body=None,limit=32768):
    require(host in probes.TOOL_HOSTS,"Unsupported test host")
    auth=base64.b64encode((probes.username(tag)+":"+runtime.probe_secret).encode()).decode()
    conn=http.client.HTTPSConnection("127.0.0.1",runtime.probe_port,timeout=8,context=ssl.create_default_context())
    conn.set_tunnel(host,443,{"Proxy-Authorization":"Basic "+auth})
    try:
        now=time.monotonic()
        conn.request("GET" if body is None else "POST",path,body,{"Host":host,"Connection":"close",
                     "Accept":"application/dns-json" if host=="cloudflare-dns.com" else "*/*"})
        with conn.getresponse() as response:
            content=response.read(limit+1)
        require(len(content)<=limit,"Provider exceeded response limit")
        return response.status,content,max(time.monotonic()-now,.000001)
    finally:
        conn.close()


def run(runtime,data):
    tag=data.get("tag","direct")
    tool=data.get("tool")
    try:
        if data.get("system") is True:
            return direct(tool,data)
        if tool=="ip":
            return probes.check(runtime,data)
        with runtime.lock:
            require(runtime.running and runtime.active and data.get("revision")==runtime.active["revision"],
                    "Start the core and refresh before testing a destination")
            process=runtime.process
            require(tag=="direct" or any(r["config"].get("tag")==tag and r.get("enabled",True)
                    for section in ("endpoints","outbounds") for r in runtime.active[section]),"Invalid destination")
        if tool=="speed":
            status,content,elapsed=request(runtime,tag,"speed.cloudflare.com","/__down?bytes=1000000",limit=1000000)
            require(status==200 and len(content)==1000000,"Download test unavailable")
            status,_,duration=request(runtime,tag,"speed.cloudflare.com","/__up",b"x"*250000)
            require(200<=status<300,"Upload test unavailable")
            value={"download_Mbps":round(8/elapsed,2),"upload_Mbps":round(2/duration,2)}
        elif tool=="dns":
            host=hostname(data.get("host"))
            status,content,_=request(runtime,tag,"cloudflare-dns.com","/dns-query?type=A&name="+host)
            require(status==200,"DNS provider unavailable")
            result=json.loads(content)
            value={"resolver":"Cloudflare DNS over HTTPS","status":result["Status"],
                   "answers":[r["data"] for r in result.get("Answer",[])][:32]}
        elif tool=="http":
            status,_,elapsed=request(runtime,tag,"www.gstatic.com","/generate_204")
            value={"host":"www.gstatic.com","https_status":status,"latency_ms":round(elapsed*1000)}
        else:
            raise ValueError("Choose a supported test for this path")
        require(runtime.running and runtime.process is process,"Core restarted during test")
        return value
    except (OSError,http.client.HTTPException,KeyError,UnicodeError,json.JSONDecodeError,subprocess.TimeoutExpired):
        raise ValueError("Test failed. Check the target, network and server permissions.") from None


def wireguard(config):
    def line(key,value):
        if isinstance(value,list):
            value=", ".join(value)
        require(not re.search(r"[\r\n\x00]",str(value)), "Invalid WireGuard field")
        return f"{key} = {value}"
    lines=["[Interface]",line("PrivateKey",config["private_key"]),line("Address",config["address"])]
    for key,name in (("listen_port","ListenPort"),("mtu","MTU")):
        if config.get(key):lines.append(line(name,config[key]))
    for peer in config.get("peers",[]):
        lines.extend(["","[Peer]",line("PublicKey",peer["public_key"]),line("AllowedIPs",peer.get("allowed_ips",[]))])
        if peer.get("address"):
            host=peer["address"]
            lines.append(line("Endpoint",("["+host+"]" if ":" in host else host)+":"+str(peer["port"])))
        for key,name in (("pre_shared_key","PresharedKey"),("persistent_keepalive_interval","PersistentKeepalive")):
            if peer.get(key):lines.append(line(name,peer[key]))
    return "\n".join(lines)+"\n"
