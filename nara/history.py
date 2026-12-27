"""Bounded change history. Do not serialize free-form values or field names."""
import json
import time
from .config import COLLECTIONS

NUMBERS = {"port","listen_port","server_port","public_port","quota_bytes","reset_days","activation_days",
           "mtu","keep","days","interval","hour","threshold","timeout","weekday"}
FLAGS = {"enabled","block_private","core_features_enabled","insecure","remote","monitor"}
FIELDS = NUMBERS | FLAGS | set("""name label type tag config inbound_ids group_ids tags note expires_at
activated_at next_reset_at password private_key key token tls tls_id users server server_address server_name
public_url subscription_url dns_final time_zone skin color_mode address transport listen listen_options
server_options client_options extra_options extra_client_options multiplex path domain domain_suffix
action outbound rule_set network url format rules network_namespace certificate peers psk snell_psk
uuid userkey username email telegram_id secret log certificate_providers ntp dns experimental route
schedule targets""".split())


def details(old, new, prefix=""):
    output = []
    for key in sorted(old.keys() | new.keys()):
        a, b = old.get(key), new.get(key)
        if a == b and (key in old) == (key in new):
            continue
        field = prefix + (key if key in FIELDS else "other")
        if key == "config" and isinstance(a, dict) and isinstance(b, dict) and not prefix:
            output.extend(details(a, b, "config."))
            continue
        item = {"field":field}
        if (key in NUMBERS and type(a) is int and type(b) is int or
                key in FLAGS and type(a) is bool and type(b) is bool):
            item.update(before=a, after=b)
        if item not in output:
            output.append(item)
        if len(output) >= 32:
            break
    return output[:32]


def diff(old, new):
    for section in ("settings", "core_options"):
        fields = details(old.get(section, {}), new.get(section, {}))
        if fields:
            yield {"section":section,"action":"edit","fields":fields}
    for section in COLLECTIONS:
        before = {r["id"]:r for r in old.get(section, [])}
        after = {r["id"]:r for r in new.get(section, [])}
        if before.keys() == after.keys() and list(before) != list(after):
            yield {"section":section,"action":"reorder"}
        for index, (ident, row) in enumerate(after.items(), 1):
            if ident not in before:
                yield {"section":section,"action":"add","position":index}
            elif row != before[ident]:
                yield {"section":section,"action":"edit","position":index,"fields":details(before[ident], row)}
        for index, ident in enumerate(before, 1):
            if ident not in after:
                yield {"section":section,"action":"delete","position":index}


def prune(db, days, now):
    if not days:
        db.execute("DELETE FROM changes")
        return
    db.execute("DELETE FROM changes WHERE at < ?", (now - days*86400,))
    db.execute("DELETE FROM changes WHERE id NOT IN (SELECT id FROM changes ORDER BY id DESC LIMIT 500)")


def record(db, revision, items, days=30):
    now = time.time()
    if days:
        db.execute("INSERT INTO changes(at,revision,summary) VALUES(?,?,?)",
                   (now, revision, json.dumps(items[:100])))
    prune(db, days, now)


def commit(db, state, reset, restore):
    old = json.loads(db.execute("SELECT value FROM kv WHERE key='state'").fetchone()[0])
    policy = db.execute("SELECT value FROM kv WHERE key='operations'").fetchone()
    days = json.loads(policy[0])["days"] if policy else 30
    changes = list(diff(old, state))
    if reset:
        changes.insert(0, {"section":"clients","action":"reset traffic"})
    if restore:
        changes.insert(0, {"section":"settings","action":"restore"})
    if changes:
        if len(changes)>100:
            changes[99] = {"section":"batch","action":"more","count":len(changes)-99}
        record(db, state["revision"], changes, days)


def page(store, days, offset=0):
    with store.connect() as db:
        rows = db.execute("SELECT at,revision,summary FROM changes WHERE at>=? ORDER BY id DESC LIMIT 21 OFFSET ?",
                          (time.time()-days*86400,offset)).fetchall()
    return {"more":len(rows)>20,"changes":[{"at":r[0],"revision":r[1],"items":json.loads(r[2])} for r in rows[:20]]}
