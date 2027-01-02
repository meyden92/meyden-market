# Issue tracker: GitLab

Issues and specs for this repo live as GitLab issues and tasks.

The **tracker skill** is `meyden-gitlab:gitlab`. **Invoke it before any tracker operation and follow its rules**: it carries the organisation's issue lifecycle, the merge-request conventions, and the traps of the GitLab connector's tools named below. That skill is required: if it is not available, stop and ask the user to install the `meyden-gitlab` plugin.

Where a skill says pull request or PR, this repo has a merge request, written `!N`. The ledger line of an epic run stays `Finished: PR #<n>`, with the merge request's number.

## When a skill says "publish to the issue tracker"

Create a work item with `save_work_item`: `type_name: Issue` for a spec, an epic or standalone work, `type_name: Task` for a ticket of an epic.

## When a skill says "fetch the relevant ticket"

Read it with the GitLab connector's `get_work_item` tool (`project_id`, `work_item_iid`, `include: ["notes"]`).

## Epics

Planned work that breaks into several tickets is an **epic**: one umbrella issue that owns them, titled `[Epic] <what it delivers>`. Create it before the tickets so each can be attached. Work that is not a body of work (a lone bug report, a single improvement) stays standalone unless the user says otherwise.

- **Membership**: the epic is an issue, its tickets are its child **tasks**. Attach each with `parent_id`, the epic's global id. An issue cannot be the child of an issue, so a standalone issue joins an epic only after the user changed its type to Task in GitLab. The children are not mirrored into the epic's body.
- **Read the tickets**: `list_work_items` with the epic's `parent_iid` and `state: all`. A child titled `[Obsolete] …` is not a ticket of the epic.
- **Blocking**: one line in the blocked ticket's body, directly under the TL;DR: `Blocked by #12, #15` (`Blockiert durch` on a German-language project). It is the only record of the edge, so write it on publishing, keep it current, and read it from the body.
- **Detach**: the connector cannot take a ticket off its epic. Prefix its title with `[Obsolete] ` and name it in your report, for the user to remove the parent in GitLab.

## Wayfinding operations

Used by `/meyden-devflow:wayfinder`. The **map** is a single issue with **child** tasks as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. Its tickets are its child tasks.
- **Child ticket**: a task under the map, labelled `wayfinder:<type>` (`research`/`prototype`/`interview`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: the `Blocked by` line described above. A ticket is unblocked when every issue in it is closed.
- **Frontier query**: the map's open tasks with no assignee and no open blocker, in map order; the first wins. `list_work_items` with the map's `parent_iid`, `state: all` and `sort: CREATED_ASC` gives the state of each child; `get_work_item` on the open ones gives assignee and `Blocked by` line.
- **Claim**: assign the ticket to the user (`get_user` with `me: true` gives the id for `assignee_ids`), the session's first write.
- **Resolve**: comment the answer, close the ticket, then add a context pointer (gist + link) under the map's `## Decisions so far` heading.
