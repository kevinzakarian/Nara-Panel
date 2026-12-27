"""Opt-in client formats. An unqualified subscription remains Sing-box JSON."""
import base64
import hashlib
import json
import ssl
from . import client_links

FORMATS = {"auto":"Automatic", "clash":"Clash", "mihomo":"Mihomo / Clash Meta", "happ":"Happ"}
HAPP = {"vless", "vmess", "trojan"}


def choose(requested, agent):
    if requested != "auto":
        return requested
    agent = agent.lower()
    if "happ" in agent:
        return "happ"
    if any(name in agent for name in ("mihomo", "clash.meta", "clash-verge", "clash meta", "clashmeta")):
        return "mihomo"
    return "clash" if "clash" in agent else "json"


def proxy(item, meta):
    kind = item["type"]
    if kind not in ({"vless","vmess","trojan","tuic","hysteria2","anytls"} if meta else {"vmess","trojan"}):
        return None
    tr = item.get("transport", {})
    network = tr.get("type", "tcp")
    tls = item.get("tls", {})
    if network not in ("tcp","ws","grpc","http") or tls.get("reality") or tls.get("ech"):
        return None
    if item.get("obfs") and item["obfs"].get("type") != "salamander":
        return None
    row = {"name":item["tag"], "type":kind, "server":item["server"], "port":item["server_port"], "udp":True}
    for key in ("password","uuid","flow"):
        if item.get(key):
            row[key] = item[key]
    if kind == "vmess":
        row.update(alterId=item.get("alter_id", 0), cipher=item.get("security", "auto"))
    if kind == "tuic":
        for key in ("congestion_control","udp_relay_mode"):
            if item.get(key):
                row[key.replace("_","-")] = item[key]
    if kind == "hysteria2" and item.get("obfs"):
        row.update(obfs="salamander")
        row["obfs-password"] = item["obfs"]["password"]
    if tls.get("enabled"):
        if kind in ("vmess","vless"):
            row["tls"] = True
        if tls.get("server_name"):
            row["servername" if kind in ("vmess","vless") else "sni"] = tls["server_name"]
        if tls.get("alpn"):
            row["alpn"] = tls["alpn"]
        row["skip-cert-verify"] = bool(tls.get("insecure"))
        if tls.get("certificate") and not tls.get("insecure"):
            if not meta:
                return None
            pem = tls["certificate"]
            try:
                der = ssl.PEM_cert_to_DER_cert("\n".join(pem) if isinstance(pem, list) else pem)
            except (ValueError, TypeError):
                return None
            row["fingerprint"] = hashlib.sha256(der).hexdigest()
    if network != "tcp":
        row["network"] = network
        if network == "ws":
            row["ws-opts"] = {"path":tr.get("path","/"),"headers":tr.get("headers",{})}
        elif network == "grpc":
            row["grpc-opts"] = {"grpc-service-name":tr.get("service_name","")}
        else:
            headers = {k:v if isinstance(v,list) else [v] for k,v in tr.get("headers",{}).items()}
            if tr.get("host"):
                headers["Host"] = tr["host"] if isinstance(tr["host"],list) else [tr["host"]]
            row["http-opts"] = {"path":[tr.get("path","/")],"headers":headers}
    return row


def render(kind, config, state, client, totals):
    if kind in ("json","sing-box"):
        return config, "application/json; charset=utf-8"
    if kind == "happ":
        allowed = {r["tag"] for r in config["outbounds"] if r["type"] in HAPP
                   and r.get("transport",{}).get("type","tcp") in ("tcp","ws","grpc","httpupgrade")
                   and not any(r.get("tls",{}).get(k) for k in ("certificate","reality","ech"))}
        urls = [r["url"] for r in client_links.links(state,client,totals) if r["name"] in allowed]
        if urls:
            return base64.b64encode("\n".join(urls).encode()), "text/plain; charset=utf-8"
    if kind in ("clash","mihomo"):
        rows = [p for r in config["outbounds"] if (p := proxy(r, kind=="mihomo"))]
        if rows:
            names = [r["name"] for r in rows]
            group = "NARA"
            while group in names:
                group += "-exit"
            # JSON flow values are YAML-compatible and quote all untrusted scalars.
            lines = ["mode: rule", "proxies:"] + ["  - " + json.dumps(r) for r in rows]
            lines += ["proxy-groups:", "  - " + json.dumps({"name":group,"type":"select","proxies":names}),
                      "rules:", '  - "MATCH,' + group + '"']
            return "\n".join(lines)+"\n", "application/yaml; charset=utf-8"
    return None, None
