"""meyden-gh branches against a real repository with a bare remote and a stubbed gh."""
import os
import subprocess
import sys
import tempfile
import textwrap
import unittest

VERB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts", "github", "branches.py")

# gh pr list --head <branch>: merged for "done", open for "wip", nothing for the rest
GH_STUB = textwrap.dedent("""\
    #!/bin/sh
    while [ $# -gt 0 ]; do [ "$1" = --head ] && branch=$2; shift; done
    case "$branch" in
      done) echo '[{"number": 7, "state": "MERGED"}]' ;;
      wip) echo '[{"number": 8, "state": "OPEN"}]' ;;
      *) echo '[]' ;;
    esac
""")


def sh(cwd, *args):
    return subprocess.run(args, cwd=cwd, capture_output=True, text=True, check=True).stdout


class BranchesTest(unittest.TestCase):
    def setUp(self):
        root = tempfile.mkdtemp()
        self.remote, self.repo, stubs = (os.path.join(root, d) for d in ("remote.git", "repo", "stubs"))
        os.mkdir(stubs)
        with open(os.path.join(stubs, "gh"), "w") as f:
            f.write(GH_STUB)
        os.chmod(os.path.join(stubs, "gh"), 0o755)
        self.env = dict(os.environ, PATH=stubs + os.pathsep + os.environ["PATH"])
        sh(root, "git", "init", "-q", "--bare", self.remote)
        sh(root, "git", "init", "-q", "-b", "main", self.repo)
        for key, value in (("user.name", "t"), ("user.email", "t@example.com")):
            sh(self.repo, "git", "config", key, value)
        sh(self.repo, "git", "commit", "-q", "--allow-empty", "-m", "init")
        sh(self.repo, "git", "remote", "add", "origin", self.remote)
        sh(self.repo, "git", "push", "-q", "-u", "origin", "main")
        for branch in ("done", "wip", "orphan", "live"):
            sh(self.repo, "git", "switch", "-q", "-c", branch, "main")
            sh(self.repo, "git", "commit", "-q", "--allow-empty", "-m", "work on " + branch)
            sh(self.repo, "git", "push", "-q", "-u", "origin", branch)
        sh(self.repo, "git", "switch", "-q", "main")
        for branch in ("done", "wip", "orphan"):
            sh(self.repo, "git", "push", "-q", "origin", "--delete", branch)

    def run_verb(self, *args):
        return subprocess.run([sys.executable, VERB, *args], cwd=self.repo, env=self.env,
                              capture_output=True, text=True, check=True).stdout

    def local_branches(self):
        return sh(self.repo, "git", "branch", "--format=%(refname:short)").split()

    def test_lists_without_deleting(self):
        out = self.run_verb()
        self.assertIn("delete (PR #7 merged)", out)
        self.assertIn("keep: PR #8 open", out)
        self.assertIn("keep: no pull request", out)
        self.assertNotIn("live", out)
        self.assertIn("done", self.local_branches())

    def test_apply_deletes_only_merged(self):
        out = self.run_verb("--apply")
        self.assertIn("restore: git branch done", out)
        self.assertEqual(sorted(self.local_branches()), ["live", "main", "orphan", "wip"])

    def test_checked_out_branch_is_kept(self):
        sh(self.repo, "git", "switch", "-q", "done")
        self.run_verb("--apply", "--no-fetch")
        self.assertIn("done", self.local_branches())


if __name__ == "__main__":
    unittest.main()
