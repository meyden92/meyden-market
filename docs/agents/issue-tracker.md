# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues.

The **tracker skill** is `meyden-github:github`. **Invoke it before any tracker operation and follow its rules**: it carries the organisation's issue lifecycle, the pull-request conventions, and the traps of the GitHub connector's tools named below. That skill is required: if it is not available, stop and ask the user to install the `meyden-github` plugin.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it with the GitHub connector's `issue_read` tool (method `get`), its comments with method `get_comments`.

## Epics

Planned work that breaks into several tickets is an **epic**: one umbrella issue that owns them, titled `[Epic] <what it delivers>`. Create it before the tickets so each can be attached. Work that is not a body of work (a lone bug report, a single improvement) stays standalone unless the user says otherwise.

- **Membership**: the epic is an **ordinary issue**, its tickets are its **native sub-issues**. Attach at creation (`issue_write` with `parent_issue_number`) or after the fact (`sub_issue_write`). GitHub renders the list with a progress bar; don't mirror the children into the epic's body, and don't encode membership in titles.
- **Read the tickets**: `issue_read` with `get_sub_issues`.
- **Blocking**: a native dependency, separate from membership, written explicitly (`issue_dependency_write`, type `blocked_by`), free to cross repositories (`owner/repo#N`), and read with `issue_dependency_read`. It is never written into the body, where a copy drifts and then lies.
- **Detach**: `sub_issue_write` with `remove`.

## Wayfinding operations

Used by `/meyden-devflow:wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. Its tickets are its native sub-issues.
- **Child ticket**: a sub-issue of the map, labelled `wayfinder:<type>` (`research`/`prototype`/`interview`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's **native issue dependency**, the canonical, UI-visible representation. A ticket is unblocked when every blocker is closed.
- **Frontier query**: the map's open sub-issues with no assignee and no open blocker, in map order; the first wins. `issue_read` with `get_sub_issues` on the map gives state and assignees of each child; for the open, unassigned ones, `issue_dependency_read` with `get_blocked_by` lists the blockers with their state, closed ones included.
- **Claim**: assign the ticket to the user (`get_me` gives the login), the session's first write.
- **Resolve**: comment the answer, close the ticket as completed, then add a context pointer (gist + link) under the map's `## Decisions so far` heading.
