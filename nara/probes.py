"""On-demand HTTPS measurements through the active core's tagged destinations."""
import base64
import hashlib
import http.client
import ipaddress
import json
import re
import socket
import ssl
import time

from .config import require

INBOUND = "__nara_probe"
HOST = "ipinfo.io"
TOOL_HOSTS = [HOST,"speed.cloudflare.com","cloudflare-dns.com","www.gstatic.com"]


def username(tag):
    return "probe-" + hashlib.sha256(tag.encode()).hexdigest()


def configure(config, port, secret):
    rows = config["inbounds"] + config.get("services", []) + config.get("endpoints", [])
    require(all(row.get("tag") != INBOUND and row.get("listen_port") != port for row in rows),
            "Listener conflicts with private destination diagnostics")
    users, rules = [], []
    for row in config["outbounds"] + config.get("endpoints", []):
        tag = row.get("tag")
        if not tag:
            continue
        name = username(tag)
        users.append({"username": name, "password": secret})
        rules.append({"inbound": INBOUND, "auth_user": name, "domain": TOOL_HOSTS, "port": 443,
                      "network": "tcp", "action": "route", "outbound": tag})
    rules.append({"inbound": INBOUND, "action": "reject"})
    config["inbounds"].append({"type": "http", "tag": INBOUND, "listen": "127.0.0.1",
                               "listen_port": port, "users": users})
    config["route"]["rules"][:0] = rules
    return config


def measure(port, secret, tag, timeout):
    # CONNECT uses only loopback. TLS and hostname validation are end-to-end.
    connection = http.client.HTTPSConnection("127.0.0.1", port, timeout=timeout, context=ssl.create_default_context())
    auth = base64.b64encode((username(tag) + ":" + secret).encode()).decode()
    connection.set_tunnel(HOST, 443, {"Proxy-Authorization": "Basic " + auth})
    result = {"tag": tag}
    try:
        start = time.monotonic()
        connection.request("GET", "/json", headers={"Host": HOST, "Connection": "close", "Accept": "application/json"})
        response = connection.getresponse()
        result["latency_ms"] = round((time.monotonic() - start) * 1000)
        if response.status != 200:
            result["error"] = f"IP lookup returned HTTP {response.status}"
        else:
            data = json.loads(response.read(16385))
            if not isinstance(data, dict) or not isinstance(data.get("ip"), str):
                raise ValueError
            result["ip"] = str(ipaddress.ip_address(data["ip"]))
            for field, key, pattern in [("org", "asn", r"AS[0-9]+\b"), ("country", "country", r"[A-Z]{2}$")]:
                match = re.match(pattern, str(data.get(field, "")))
                if match:
                    result[key] = match.group()
                    if field=="org":
                        provider=data[field][match.end():].strip()
                        if provider and len(provider)<=100 and provider.isprintable():
                            result["provider"]=provider
    except (TimeoutError, socket.timeout):
        result["error"] = "Connection timed out"
    except ssl.SSLError:
        result["error"] = "TLS verification or handshake failed"
    except (OSError, http.client.HTTPException):
        result["error"] = "Could not connect through this destination"
    except (ValueError, RecursionError):
        result["error"] = "Invalid IP lookup response"
    finally:
        connection.close()
    result["checked_at"] = int(time.time())
    return result


def check(runtime, data):
    timeout = data.get("timeout", 10)
    require(type(timeout) is int and 2 <= timeout <= 15, "Choose a timeout between 2 and 15 seconds")
    tag = data.get("tag")
    with runtime.lock:
        active = runtime.active
        require(runtime.running and active and active["revision"] == data.get("revision"), "Apply settings and refresh before testing")
        tags = {row["config"].get("tag") for key in ("outbounds", "endpoints")
                for row in active.get(key, []) if row.get("enabled", True)}
        require(isinstance(tag, str) and tag and (tag == "direct" or tag in tags), "Unknown or disabled destination")
        process = runtime.process
    result = measure(runtime.probe_port, runtime.probe_secret, tag, timeout)
    with runtime.lock:
        require(runtime.running and process is runtime.process, "Core restarted during test. Retry.")
    return result


def preview(state, data):
    """Conservative static preview. Stop at conditions that need live metadata."""
    from .config import CLIENT_DNS_ADDRESS
    require(data.get("revision") == state["revision"], "Refresh the page before previewing")
    inbound, network, port = (data.get(k) for k in ("inbound", "network", "port"))
    listener = next((r for r in state["inbounds"] + state.get("endpoints", [])
                     if r.get("enabled", True) and r.get("tag") == inbound), None)
    require(listener and network in ("tcp", "udp") and type(port) is int and 1 <= port <= 65535,
            "Choose an enabled inbound, network and port")
    host = data.get("host")
    require(isinstance(host, str) and 0 < len(host) <= 253 and re.fullmatch(r"[a-zA-Z0-9_.:-]+", host),
            "Enter a domain or IP address without a scheme")
    host = host.lower().rstrip(".")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        require(host and ":" not in host, "Invalid IP address")
        ip = None
    if host == CLIENT_DNS_ADDRESS and port == 53 and listener.get("mode") != "native":
        return {"result": "Managed DNS → hijack-dns"}
    private = ip and (ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_unspecified or
                      any(ip in ipaddress.ip_network(net) for net in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7")))
    if private and state["settings"]["block_private"]:
        return {"result": "Private network protection → reject"}
    for index, row in enumerate(state.get("route_rules", []), 1):
        rule = row["config"]
        if not row.get("enabled", True) or rule.get("action") == "direct":
            continue

        def values(key):
            value = rule.get(key, [])
            return value if isinstance(value, list) else [value]

        prefix = f"Rule {index} → "
        unknown = {"result": prefix + "Needs live core evaluation"}
        if rule.get("invert") or rule.get("type") == "logical":
            return unknown
        if any(values(k) and v not in values(k) for k, v in (("inbound", inbound), ("network", network))):
            continue
        if set(rule) - {"type", "action", "outbound", "inbound", "network", "port", "domain", "domain_suffix",
                        "domain_keyword", "ip_cidr", "ip_is_private", "invert"}:
            return unknown
        if values("port") and port not in values("port"):
            continue
        if any(values(k) for k in ("domain", "domain_suffix", "domain_keyword", "ip_cidr")) or rule.get("ip_is_private"):
            if ip:
                if not ((private and rule.get("ip_is_private")) or
                        any(ip in ipaddress.ip_network(net, strict=False) for net in values("ip_cidr"))):
                    continue
            elif not (host in values("domain") or any(host == d or host.endswith("." + d.lstrip(".")) for d in values("domain_suffix"))
                      or any(d in host for d in values("domain_keyword"))):
                continue
        action = rule.get("action", "route")
        if action == "route" and rule.get("outbound"):
            return {"result": prefix + rule["outbound"]}
        if action in ("reject", "hijack-dns"):
            return {"result": prefix + action}
        return unknown
    return {"result": "Default → " + (state.get("core_options", {}).get("route", {}).get("final") or "direct")}
