#!/usr/bin/env python3
"""Local branches whose branch on the remote is gone, and which of them are safe to delete.

After a pull request is merged and its head branch deleted on GitHub, the local branch stays
behind with its upstream marked `[gone]`. A squash or rebase merge leaves its commits out of
the default branch, so `git branch -d` refuses them and `git branch --merged` does not list
them. What tells a finished branch from one whose remote was deleted by mistake is its pull
request: only a branch with a merged pull request is deleted.

Kept, with the reason: the checked-out branch, a branch checked out in another worktree, and a
branch whose pull request is open, closed unmerged, missing or unreadable. Every deleted branch
is printed with its commit, so `git branch <name> <sha>` restores it.

Usage:
    meyden-gh branches [--apply] [--no-fetch]
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys


def git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def gone_branches() -> list[dict]:
    fmt = "%(refname:short)%00%(upstream:track)%00%(objectname:short)%00%(contents:subject)"
    rows = []
    for line in git("for-each-ref", f"--format={fmt}", "refs/heads").splitlines():
        name, track, sha, subject = line.split("\0")
        if track == "[gone]":
            rows.append({"name": name, "sha": sha, "subject": subject})
    return rows


def worktree_branches() -> dict[str, str]:
    """Branch name -> path of the worktree it is checked out in."""
    found, path = {}, ""
    for line in git("worktree", "list", "--porcelain").splitlines():
        if line.startswith("worktree "):
            path = line[len("worktree "):]
        elif line.startswith("branch refs/heads/"):
            found[line[len("branch refs/heads/"):]] = path
    return found


def pull_request(branch: str) -> tuple[str, str]:
    """(state, label) of the newest pull request with this head branch."""
    result = subprocess.run(
        ["gh", "pr", "list", "--head", branch, "--state", "all", "--limit", "1", "--json", "number,state"],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        return "unknown", "pull request not readable (gh: %s)" % (result.stderr.strip().splitlines() or ["failed"])[-1]
    prs = json.loads(result.stdout or "[]")
    if not prs:
        return "none", "no pull request"
    return prs[0]["state"].lower(), "PR #%d %s" % (prs[0]["number"], prs[0]["state"].lower())


def main() -> int:
    parser = argparse.ArgumentParser(prog="meyden-gh branches", description="Local branches whose branch on the remote is gone; --apply deletes those with a merged pull request.")
    parser.add_argument("--apply", action="store_true", help="delete the branches marked 'delete'")
    parser.add_argument("--no-fetch", action="store_true", help="skip `git fetch --prune` first")
    args = parser.parse_args()

    if not args.no_fetch:
        subprocess.run(["git", "fetch", "--prune", "--quiet"], check=False)
    current = git("branch", "--show-current").strip()
    worktrees = worktree_branches()
    rows = gone_branches()
    if not rows:
        print("No local branch has a gone remote branch.")
        return 0

    to_delete = []
    for row in rows:
        state, label = pull_request(row["name"])
        if row["name"] == current:
            verdict = "keep: checked out here"
        elif row["name"] in worktrees:
            verdict = "keep: checked out in %s" % worktrees[row["name"]]
        elif state == "merged":
            verdict = "delete"
            to_delete.append(row)
        else:
            verdict = "keep: %s" % label
        print("%-40s %s  %s  · %s" % (row["name"], row["sha"], verdict if verdict != "delete" else "delete (%s)" % label, row["subject"]))

    if not args.apply:
        if to_delete:
            print("\n%d to delete. Run with --apply to delete them." % len(to_delete))
        return 0
    for row in to_delete:
        subprocess.run(["git", "branch", "-D", row["name"]], check=True, capture_output=True)
        print("deleted %s (was %s; restore: git branch %s %s)" % (row["name"], row["sha"], row["name"], row["sha"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
