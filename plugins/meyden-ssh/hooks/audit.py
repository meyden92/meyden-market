#!/usr/bin/env python3
"""Audit log of remote commands: one JSON line per event in ${CLAUDE_PLUGIN_DATA}/audit.jsonl.

  audit.py ran     PostToolUse: the command ran and exited 0
  audit.py failed  PostToolUseFailure: the command ran and failed (exit code from the error)

remote_guard.py writes the deny and ask decisions itself through record(). Only commands
with a part that runs on a remote host are logged. Like the guard, a hook that breaks the
session is worse than a missing line, so an unreadable payload or an unwritable log is a no-op.
"""
import datetime
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def record(payload, hosts, decision, exit_code=None, reason=None):
    data = os.environ.get("CLAUDE_PLUGIN_DATA")
    if not data:
        return
    line = {
        "time": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "session": payload.get("session_id"),
        "tool_use_id": payload.get("tool_use_id"),
        "hosts": hosts,
        "command": payload.get("tool_input", {}).get("command"),
        "decision": decision,
        "exit": exit_code,
    }
    if reason:
        line["reason"] = reason
    try:
        os.makedirs(data, exist_ok=True)
        with open(os.path.join(data, "audit.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")
    except OSError:
        pass


def main(mode):
    from remote_guard import pinned_host, remote_segments
    try:
        payload = json.load(sys.stdin)
    except Exception:
        return 0
    if not isinstance(payload, dict) or payload.get("tool_name") not in ("Bash", "Monitor"):
        return 0
    cmd = (payload.get("tool_input") or {}).get("command")
    if not isinstance(cmd, str):
        return 0
    hosts = sorted({host for host, _ in remote_segments(cmd, pinned_host(str(payload.get("session_id") or "")))})
    if not hosts:
        return 0
    if mode == "ran":
        record(payload, hosts, "ran", 0)
    else:
        error = str(payload.get("error") or "")
        code = re.search(r"Exit code (\d+)", error)
        record(payload, hosts, "interrupted" if payload.get("is_interrupt") else "failed", int(code.group(1)) if code else None)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "ran"))
