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

- Call the Skill tool with "meyden-devflow:tdd" where possible, at pre-agreed seams.
- Run typechecking regularly, single test files regularly, and the full test suite once at the end.
- Keep the RED and GREEN output of each test cycle: it is the evidence the review reads.
- Commit to the current branch.

## A single ticket

Implement it in this conversation and commit it. Then call the Skill tool with "meyden-devflow:code-review" to review all commits made in this session, and commit the fixes on top. Before you call the ticket done, run the full test suite fresh and read its output: a result from earlier in the session, or a subagent's word, does not count.

## A spec with tickets

Before any other step of an epic run, read [epic.md](epic.md) and follow it: it holds who decides what, the ledger, the subagents and the run itself.

## After the user's sign-off

When the user tells you to merge the pull request, or says the ticket or epic is finished, closing the issues is part of that request. Call the Skill tool with "meyden-github:github" and follow its **Close out finished work** workflow in the same turn, without being asked for it. After an epic run, the ledger says which tickets are finished: those with a `complete` line. A `blocked` ticket stays open, and so does its epic.
