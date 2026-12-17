"""remote_guard.py as Claude Code runs it: a PreToolUse payload on stdin."""
import json
import os
import subprocess
import sys
import unittest

GUARD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hooks", "remote_guard.py")


def run(tool, command):
    payload = {"tool_name": tool, "tool_input": {"command": command}, "session_id": "test-no-pin"}
    out = subprocess.run(
        [sys.executable, GUARD], input=json.dumps(payload), capture_output=True, text=True, timeout=20
    ).stdout
    return json.loads(out)["hookSpecificOutput"] if out.strip() else {}


class GuardTest(unittest.TestCase):
    def test_bash_follow_is_denied(self):
        self.assertEqual(run("Bash", "ssh -o BatchMode=yes app1 tail -f /var/log/app.log").get("permissionDecision"), "deny")

    def test_monitor_follow_is_allowed(self):
        self.assertNotIn("permissionDecision", run("Monitor", "ssh -o BatchMode=yes app1 tail -f /var/log/app.log"))

    def test_monitor_still_gets_the_other_checks(self):
        self.assertEqual(run("Monitor", "ssh -o StrictHostKeyChecking=no app1 tail -f x").get("permissionDecision"), "deny")

    def test_verb_by_full_path_is_guarded(self):
        cmd = "/plugins/cache/meyden/remote-ssh/0.2.0/scripts/meyden-ssh run 'tail -f /var/log/x'"
        self.assertEqual(run("Bash", cmd).get("permissionDecision"), "deny")

    def test_verb_by_quoted_full_path_is_guarded(self):
        cmd = "\"/plugins/my cache/remote-ssh/scripts/meyden-ssh\" run 'tail -f /var/log/x'"
        self.assertEqual(run("Bash", cmd).get("permissionDecision"), "deny")

    def test_other_tools_are_ignored(self):
        self.assertEqual(run("Read", "ssh app1 tail -f x"), {})


if __name__ == "__main__":
    unittest.main()
