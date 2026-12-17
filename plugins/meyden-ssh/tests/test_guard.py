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
        cmd = "/plugins/cache/meyden/meyden-ssh/0.2.0/scripts/meyden-ssh run 'tail -f /var/log/x'"
        self.assertEqual(run("Bash", cmd).get("permissionDecision"), "deny")

    def test_verb_by_quoted_full_path_is_guarded(self):
        cmd = "\"/plugins/my cache/meyden-ssh/scripts/meyden-ssh\" run 'tail -f /var/log/x'"
        self.assertEqual(run("Bash", cmd).get("permissionDecision"), "deny")

    def test_local_delete_next_to_ssh_is_not_asked(self):
        self.assertNotIn("permissionDecision", run("Bash", "rm -rf /tmp/build; ssh -o BatchMode=yes app1 uptime"))

    def test_local_rsync_is_not_remote(self):
        self.assertEqual(run("Bash", "rsync -a ./ /tmp/copy/ && rm -rf /tmp/copy"), {})

    def test_heredoc_text_is_not_a_command(self):
        cmd = "cat > notes.md <<'E'\nreboot the box, then rm -rf the cache\nE\nssh -o BatchMode=yes app1 uptime"
        self.assertNotIn("permissionDecision", run("Bash", cmd))

    def test_rsync_delete_dry_run_is_not_asked(self):
        self.assertNotIn("permissionDecision", run("Bash", "rsync -azn --delete ./ app1:/srv/app/"))
        self.assertNotIn("permissionDecision", run("Bash", "rsync -az --delete --dry-run ./ app1:/srv/app/"))

    def test_rsync_delete_names_host_and_target(self):
        out = run("Bash", "rsync -az --delete --exclude=.git ./ app1:/srv/app/")
        self.assertEqual(out.get("permissionDecision"), "ask")
        self.assertIn("app1:/srv/app/", out["permissionDecisionReason"])

    def test_remote_delete_quotes_the_command_part(self):
        out = run("Bash", "ssh -o BatchMode=yes app1 'docker ps; rm -rf /srv/old /srv/tmp; echo done'")
        self.assertEqual(out.get("permissionDecision"), "ask")
        reason = out["permissionDecisionReason"]
        self.assertIn("app1", reason)
        self.assertIn("rm -rf /srv/old /srv/tmp", reason)
        self.assertNotIn("echo done", reason)

    def test_quoted_argument_stays_in_the_quote(self):
        out = run("Bash", "ssh -o BatchMode=yes app1 'for d in a b; do rm -rf \"/srv/$d\" && echo gone; done'")
        self.assertIn('rm -rf "/srv/$d"', out["permissionDecisionReason"])

    def test_verb_delete_is_asked(self):
        out = run("Bash", "/x/meyden-ssh/scripts/meyden-ssh run 'rm -rf /srv/old'")
        self.assertEqual(out.get("permissionDecision"), "ask")
        self.assertIn("rm -rf /srv/old", out["permissionDecisionReason"])

    def test_verb_under_a_path_with_spaces_is_asked(self):
        cmd = "\"/opt/Application Support/plugin_1/scripts/meyden-ssh\" run 'rm -rf /srv/old'"
        out = run("Bash", cmd)
        self.assertEqual(out.get("permissionDecision"), "ask")
        self.assertIn("rm -rf /srv/old", out["permissionDecisionReason"])

    def test_other_tools_are_ignored(self):
        self.assertEqual(run("Read", "ssh app1 tail -f x"), {})


if __name__ == "__main__":
    unittest.main()
