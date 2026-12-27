"""Delegated browser access. The bootstrap owner remains separate."""
import json
import re
import uuid
from .config import require
from .store import password_hash, password_matches

ROLES = ("viewer", "operator")
READ = {"/api/session", "/api/overview"}
WRITE = {"/api/logout", "/api/team/password"}
CONTROL = {"/api/apply", "/api/check", "/api/stop"}


def allowed(role, path, writing):
    if role == "owner":
        return True
    if role not in ROLES:
        return False
    if writing:
        return path in WRITE or (role == "operator" and path in CONTROL)
    return path in READ


def members(store):
    return store.get("team", [])


def public(row):
    return {k: row[k] for k in ("id", "username", "role", "enabled")}


def change(store, data, own=None):
    rows = members(store)
    key = own or data.get("id")
    action = "password" if own else data.get("action")
    if action == "create":
        name = data.get("username")
        require(isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9_.@-]{1,64}", name), "Invalid username")
        require(name.casefold() not in {a["username"].casefold() for a in rows+[store.get("admin")]},
                "Username is already in use")
        require(len(rows) < 32, "Maximum 32 delegated accounts")
        row = dict(id=uuid.uuid4().hex, username=name, enabled=True)
        rows.append(row)
    else:
        row = next((r for r in rows if r["id"] == key), None)
        require(row is not None, "Account no longer exists")
    if action in ("create", "update"):
        require(data.get("role") in ROLES, "Choose viewer or operator")
        row["role"] = data["role"]
    if action == "update":
        require(type(data.get("enabled")) is bool, "Invalid account status")
        row["enabled"] = data["enabled"]
    elif action == "delete":
        rows.remove(row)
    elif action not in ("create", "password"):
        raise ValueError("Invalid account action")
    if own:
        current = data.get("current")
        require(isinstance(current, str) and len(current)<=256 and password_matches(current,row["password"]),
                "Current password is incorrect")
    if action in ("create", "password") or action == "update" and data.get("password"):
        password = data.get("password")
        require(isinstance(password, str) and 12 <= len(password) <= 256, "Password must contain 12–256 characters")
        row["password"] = password_hash(password)
    with store.connect() as db:
        db.execute("INSERT OR REPLACE INTO kv VALUES('team',?)", (json.dumps(rows),))
        db.execute("DELETE FROM team_sessions WHERE member=?", (row["id"],))
    store.audit("Delegated account " + action + " · " + row["username"])
    return {"ok":True}


def overview(store, runtime):
    state = store.get("state")
    totals = store.totals()
    return dict(running=runtime.running, version=runtime.version(), revision=state["revision"],
                clients=len(state["clients"]), inbounds=len(state["inbounds"]),
                upload=sum(r["upload"] for r in totals.values()),
                download=sum(r["download"] for r in totals.values()))
