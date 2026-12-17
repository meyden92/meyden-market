"""audit.jsonl as the hooks write it: guard decisions, then the result of a command that ran."""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HOOKS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hooks")


def hook(script, args, payload, data):
    env = dict(os.environ, CLAUDE_PLUGIN_DATA=data)
    subprocess.run([sys.executable, os.path.join(HOOKS, script), *args], input=json.dumps(payload),
                   capture_output=True, text=True, timeout=20, env=env)


def lines(data):
    path = os.path.join(data, "audit.jsonl")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f]


def payload(command, **extra):
    return {"tool_name": "Bash", "tool_input": {"command": command}, "session_id": "test-no-pin", "tool_use_id": "t1", **extra}


class AuditTest(unittest.TestCase):
    def setUp(self):
        self.data = tempfile.mkdtemp()

    def test_ask_then_ran(self):
        cmd = "ssh -o BatchMode=yes app1 'rm -rf /srv/old'"
        hook("remote_guard.py", [], payload(cmd), self.data)
        hook("audit.py", ["ran"], payload(cmd), self.data)
        got = lines(self.data)
        self.assertEqual([(g["decision"], g["exit"], g["hosts"]) for g in got], [("ask", None, ["app1"]), ("ran", 0, ["app1"])])
        self.assertEqual(got[0]["command"], cmd)
        self.assertIn("rm -rf /srv/old", got[0]["reason"])

    def test_failed_keeps_the_exit_code(self):
        hook("audit.py", ["failed"], payload("ssh -o BatchMode=yes app1 false", error="Exit code 3\n"), self.data)
        self.assertEqual([(g["decision"], g["exit"]) for g in lines(self.data)], [("failed", 3)])

    def test_deny_is_logged(self):
        follow = "tail " + "-f"
        hook("remote_guard.py", [], payload("ssh -o BatchMode=yes app1 %s /var/log/x" % follow), self.data)
        self.assertEqual([g["decision"] for g in lines(self.data)], ["deny"])

    def test_local_commands_are_not_logged(self):
        hook("audit.py", ["ran"], payload("rm -rf /tmp/x && rsync -a ./ /tmp/copy/"), self.data)
        self.assertEqual(lines(self.data), [])


if __name__ == "__main__":
    unittest.main()
