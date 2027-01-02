---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

## Project rules

!`bash "${CLAUDE_PLUGIN_ROOT}/scripts/lib/context.sh" implement "${CLAUDE_PROJECT_DIR}"`


Implement the work described by the user in the spec or tickets, committing to the current branch.

When the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting; the spec carries the seams agreed in `to-spec`. When the reference is ambiguous, ask.

## How to build

Every implementer (you, or a subagent you start) builds the same way:

- Before you change behaviour, call the Skill tool with "meyden-devflow:tdd".
- Run typechecking regularly, single test files regularly, and the full test suite once at the end; in an epic run the full suite runs after integration instead.
- Keep the RED and GREEN output of each test cycle: it is the evidence the review reads.
- Commit to the branch checked out where you build.

## A single ticket

Implement it in this conversation and commit it. Then call the Skill tool with "meyden-devflow:code-review" to review all commits made in this session, and commit the fixes on top. Before you call the ticket done, run the full test suite fresh and read its output: a result from earlier in the session, or a subagent's word, does not count.

## A spec with tickets

Before any other step of an epic run, read [epic.md](epic.md) and follow it: it holds who decides what, the ledger, the subagents and the run itself.

## Sign-off

An epic run that opened its pull request, or a single ticket built on a branch of its own, ends with one question to the user. Before it, list in a few lines what to try out, plus the rulings and blocked tickets that deserve a look, and the exact `CLAUDE.md` lines of any learning that is due. The question names every action it covers, for example: "Merge PR #57 into main, close the finished tickets and epic #40, and delete the epic branch and its worktree?"

A yes, an order to merge, or the word that the work is finished is the sign-off, and all of this follows from it without another question:

1. **Learnings,** when the question named any. Commit the accepted lines to `CLAUDE.md` (`AGENTS.md` where the repository has only that) on the epic branch, push, and remove their facts from `learnings.md`. A line the user refuses becomes `declined <date>` there.
2. **Checks.** Wait for the pull request's checks in a background command. Fix a red one on the branch, push and wait again; after three red rounds report instead of merging.
3. **Merge** the pull request through the tracker skill (the one `docs/agents/issue-tracker.md` names), by its merge workflow; this sign-off is the yes it asks for. Then delete the remote branch by its **Clean up branches** workflow, unless a ticket is blocked: then the branch has to survive the merge.
4. **Close the issues** by its **Close out finished work** workflow. After an epic run the ledger says which tickets are finished: those with a `complete` line. A `blocked` ticket stays open, and so does its epic.
5. **Clean up,** unless a ticket is blocked: then the epic's branch and worktree stay. Leave the worktree (ExitWorktree with `keep`) and `git worktree remove` it. Delete the local branch with `git branch -D` once its tip equals the merged pull request's head SHA. A worktree the session was started in stays; name it in the report. When git refuses, or the two commits differ, report what is there instead of forcing it.

**Done when** the pull request is merged, and every issue, branch and worktree of the work is closed or gone, or named in your report with the reason it stays.

Feedback instead of a yes is work on the same branch; ask again once it is in.
