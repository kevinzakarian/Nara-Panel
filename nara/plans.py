"""Per-account UTC service clocks and reusable defaults."""
import datetime as dt
from .config import integer, require, expiry

DAY = 86400


def stamp(seconds):
    return dt.datetime.fromtimestamp(seconds, dt.timezone.utc).isoformat()


def validate_policy(row):
    for key in ("activation_days", "reset_days"):
        integer(row.get(key, 0), 0, 36500, "Service period in days")
    if row.get("activation_days"):
        require(bool(row.get("expires_at")) == bool(row.get("activated_at")), "First-use start and expiry must be set together")
    for field in ("activated_at", "next_reset_at"):
        expiry(row.get(field))


def validate_plans(state):
    names = set()
    managed = {r["id"] for r in state["inbounds"] if r.get("mode") != "native"}
    groups = {r["id"] for r in state["client_groups"]}
    for row in state.get("client_plans", []):
        require(set(row) <= {"id","name","activation_days","reset_days","quota_bytes","inbound_ids","group_ids","tags"},
                "Unsupported plan setting")
        name = row.get("name")
        require(isinstance(name, str) and 0 < len(name.strip()) <= 64 and name.strip().casefold() not in names,
                "Enter a unique plan name of up to 64 characters")
        names.add(name.strip().casefold())
        validate_policy(row)
        integer(row.get("quota_bytes", 0), 0, 10**18, "Traffic allowance")
        for key, valid in (("inbound_ids", managed), ("group_ids", groups)):
            ids = row.get(key, [])
            require(isinstance(ids, list) and all(isinstance(i, str) and i in valid for i in ids),
                    "Choose valid inbounds and groups for this plan")
        tags = row.get("tags", [])
        require(len(row.get("group_ids", [])) <= 20 and isinstance(tags, list) and len(tags) <= 20 and
                all(isinstance(tag, str) and 1 <= len(tag) <= 32 for tag in tags), "Invalid plan tags or groups")


def configure(row, old, now):
    """Only the accounting worker can set the first-use timestamp."""
    for key in ("activated_at", "next_reset_at"):
        row.pop(key, None)
    if row.get("activation_days"):
        integer(row["activation_days"], 1, 36500, "Validity")
        if old.get("activated_at"):
            row["activated_at"] = old["activated_at"]
            row["expires_at"] = stamp(expiry(old["activated_at"]) + DAY * row["activation_days"])
        elif not old.get("activation_days") and old.get("expires_at") == row.get("expires_at"):
            row["expires_at"] = ""
    if row.get("reset_days") and (not row.get("activation_days") or row.get("activated_at")):
        integer(row["reset_days"], 1, 36500, "Reset period")
        if row["reset_days"] == old.get("reset_days") and old.get("next_reset_at"):
            row["next_reset_at"] = old["next_reset_at"]
        else:
            row["next_reset_at"] = stamp(now + row["reset_days"] * DAY)


def changes(model, deltas, now):
    used = {key for key, _, value in deltas if value > 0}
    updates, resets = {}, []
    for row in (model or {}).get("clients", []):
        ident = row["id"]
        patch = {}
        if row.get("activation_days") and not row.get("activated_at") and ident in used:
            patch.update(activated_at=stamp(now), expires_at=stamp(now + DAY * row["activation_days"]))
            if row.get("reset_days"):
                patch["next_reset_at"] = stamp(now + DAY * row["reset_days"])
        due = expiry(row.get("next_reset_at"))
        if due and due <= now and row.get("reset_days"):
            period = DAY * row["reset_days"]
            patch["next_reset_at"] = stamp(due + (1 + (now - due) // period) * period)
            resets.append(ident)
        if patch:
            updates[ident] = patch
    return updates, resets


def merge(model, updates, now):
    for row in model["clients"]:
        if row["id"] in updates:
            row.update(updates[row["id"]])
    model["policy_updated"] = now


def reconcile(state, active):
    """Retain samples collected while validating an administrative change."""
    if not active or active is state or not active.get("policy_updated"):
        return
    previous = {row["id"]:row for row in active["clients"]}
    for row in state["clients"]:
        old = previous.get(row["id"], {})
        if old.get("activated_at") and row.get("activation_days"):
            row["activated_at"] = old["activated_at"]
            row["expires_at"] = stamp(expiry(old["activated_at"]) + row["activation_days"] * DAY)
            if row.get("reset_days") and not row.get("next_reset_at"):
                row["next_reset_at"] = stamp(expiry(old["activated_at"]) + row["reset_days"] * DAY)
        if (old.get("next_reset_at") and row.get("reset_days") == old.get("reset_days")
                and (not row.get("activation_days") or row.get("activated_at"))):
            row["next_reset_at"] = old["next_reset_at"]
    state["policy_updated"] = active["policy_updated"]
