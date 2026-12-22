---
name: to-tickets
description: Break a plan, spec, or the current conversation into a set of tracer-bullet tickets, each declaring its blocking edges, published to GitHub Issues as an epic with native sub-issues and edges as native blocking links. Use when to-spec has published an epic, when a spec-planning session converged on a bug fix or single small change and the user confirmed it, or when the user asks for tickets.
---

# To Tickets

## Project rules

!`bash "${CLAUDE_PLUGIN_ROOT}/scripts/lib/context.sh" to-tickets "${CLAUDE_PROJECT_DIR}"`


Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.

The issue tracker configuration should have been provided to you. If not, tell the user to run `/meyden-devflow:setup`.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

### 2. Take stock of the tracker

A re-plan usually lands on work that already has tickets, so the plan is drafted against them, not beside them. Find every existing issue that belongs to this body of work: the spec or `[Epic]` issue the conversation or argument names, with its native sub-issues; failing that, search the project's open and closed issues for the same work through the `meyden-github:github` skill. Read each match's body and note its state: open, in progress (assigned or with an open PR), or closed.

The result is the **inventory**.

**Done when** you can name every existing issue that belongs to this work with its state, or can say where you looked and that none exists.

### 3. Survey the codebase

Read the code before drafting slices: each ticket's implementation plan names the modules and interfaces it touches, and you cannot name them without having read them.

Read the modules the work touches and the ones next to them, until you can name:

- the **existing modules, interfaces and types** the work extends, by their domain names
- the **prior art**: the closest thing this codebase already does, which the new code should end up looking like
- the **conventions** that area already follows and the new code inherits: error handling, validation, state, naming, test layout
- the **constraints** already fixed: the ADRs covering this area, and the glossary vocabulary the ticket titles and bodies must use

**Extend before inventing.** Matching what exists is the default and needs no justification. A new module, pattern or abstraction is a decision, and the ticket introducing it carries the reason nothing existing fit.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

**Done when** all four are written down, and every slice you are about to draft can be described in the project's own vocabulary.

### 4. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is one behaviour at one seam. Split a bigger one when its halves can be built side by side; halves that can only follow each other stay one ticket, because the split would add a handover and a review and save no time
- Any prefactoring should be done first

</vertical-slice-rules>

Give each ticket its **blocking edges**: the other tickets that must land before it can start. Together the tickets and their edges form a **task graph**, not a list of steps. `/meyden-devflow:implement` builds every unblocked ticket at the same time, so a run takes as long as the **longest chain** in the graph, however many tickets there are.

**Cut for width.** Shape the graph so that many tickets can start early:

- **An edge names what it carries**: the symbol, table or behaviour the blocked ticket uses and its blocker produces. A preferred order, a higher priority, a shared file or CI that would be nice to have first carries nothing and is no edge; `implement` handles shared files itself.
- **The contract lands first.** When several slices need the same types, schema, interface or app shell, the first ticket builds exactly that, with one thin path through it that proves it works. The others then depend on that ticket alone and start together.
- **A small need moves up.** When a ticket waits for a whole slice but uses one symbol from it, move that symbol into the contract ticket or an earlier ticket both can build on, and drop the edge.
- **Separate the files where the design allows it.** Tickets that keep their code in modules of their own can share a working tree; tickets that all edit one central file pay for a merge each.

Map every slice onto the inventory. Each slice is one of:

- **keep #n**: an existing ticket already covers it as written
- **revise #n**: an existing ticket covers it, but its scope, plan, or blocking edges change
- **new**: nothing in the inventory covers it

Every open inventory ticket that no slice maps to is **obsolete**. Closed tickets are finished work: the plan builds on them and cuts only what is still open.

Give each line of the spec's **Review Focus** to the ticket that owns the code it concerns, as an acceptance criterion with its test. A Review Focus line no ticket owns is a gap in the breakdown.

**Don't make a ticket out of the planning session's own documents.** Glossary entries and ADRs are written during planning, not scheduled after it (see `/meyden-devflow:spec-planning`). A ticket that says "write the ADR" records that the reasoning was once known and is now gone. If one is missing, write it now rather than filing it.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

### 5. Settle the breakdown

The breakdown is yours: how many tickets, what goes into each, their edges, and the mapping onto the inventory. The user has confirmed the work or asked for its tickets, and that covers the writes in step 6, so go from here to publishing without asking.

Check the draft and rework it until every line holds:

- [ ] Every requirement and decision in the spec or plan has a ticket that owns it.
- [ ] Every ticket is verifiable on its own and fits one fresh context window. Merge one that proves nothing alone into its neighbour.
- [ ] Every blocking edge names what it carries, and the blocked ticket's **Consumes** lists it.
- [ ] The longest chain is written down, and for each of its edges you tried to move the need up or split the blocker. What is left is a chain where every ticket needs the substance of the one before.
- [ ] Every open inventory ticket is keep, revise or obsolete.

Where the spec leaves a point open, decide it and record the decision with its reason: in the epic under "Decisions taken during planning", or in the ticket when there is no epic.

### 6. Publish the tickets to the configured tracker

**A breakdown into several tickets is an epic, and the epic gets published too.** The set of tickets is a body of work, and it needs one umbrella ticket that owns it; otherwise the plan exists only in this conversation and the tracker shows an unrelated-looking pile. If the inventory holds an `[Epic]` issue (published by `/meyden-devflow:to-spec` or by an earlier planning round), that issue **is** the epic: hang the tickets off it and bring its body up to date with the new plan. Otherwise create the epic **first**, so every ticket can reference it. This holds whether the plan came from an existing ticket or from a conversation; what stays standalone is work that was never a body of work (a lone bug report, a single improvement) or whatever the user says to leave alone.

**A bug report or a single change needs no epic.** Publish one ticket, written to the same detail bar as any other, and mention the issue the user reported or planned in its body (`Relates to #<n>`), so the work stays attached to what prompted it without an umbrella that owns nothing.

The epic's body carries what the tickets can't: what the whole thing delivers, the decisions taken while planning and why, and the shape of the passes. It is an index, not a store: it gists and links, it does not restate the tickets.

Publish the breakdown against the inventory to GitHub Issues, following `docs/agents/issue-tracker.md`, in dependency order (blockers first) so each ticket's blocking edges can reference real identifiers:

- **new**: create an issue as a native sub-issue of the epic
- **revise**: edit the existing issue in place (title, body, blocking links), then add a comment stating what changed and why
- **keep**: leave it as it is, apart from blocking links to tickets that are new in this round
- **obsolete**: when a slice supersedes it, comment which one, remove the agent-grabbable label and detach it from the epic, so `/meyden-devflow:implement` does not build it. It stays open, because closing an issue is the user's call. One that still stands on its own stays as it is

The epic is an **ordinary issue** with an `[Epic] ` title prefix, and each ticket is attached as its **native sub-issue** (`--parent <epic>`). Blocking edges between tickets are a **separate** relation from that membership: native `blocked-by` dependencies, written explicitly; use both, never one in place of the other. Apply the label that marks a ticket agent-grabbable, and any workstream or priority labels the project already uses, reading its existing vocabulary rather than inventing names. The `github` skill holds the mechanics.

Do NOT close any pre-existing issue the plan came from.

**A ticket body is a blueprint.** A developer, or a fresh agent context, must be able to implement the slice without re-deriving the design: which existing modules it extends, which prior art it imitates, every decision planning took about this slice, and what must be true when it is done. A title plus a checklist is not a ticket. Write the sections in the project's language (e.g. `## Problem` / `## Lösungsplan` / `## Akzeptanzkriterien` on a German project).

**Done when** every inventory ticket is kept, revised, or handled as obsolete, every new issue covers work that no existing ticket covered, and every published ticket meets that bar. If you cannot write a ticket's implementation plan, you have not read enough code; go back to it rather than publish a vague ticket that sends an agent off to invent structure the codebase already has.

<issue-template>

## TL;DR

One or two sentences: what this ticket builds and why.

## Problem

The current state and why it cannot stay: what is missing, wrong, or blocked, in the project's domain vocabulary.

## Solution plan

A numbered list of implementation steps a developer can follow without further design work. Each step names the module, interface, or symbol it touches, by its domain name rather than by file path, says whether it extends something existing or adds something new, and states what changes and why. Cover every layer the slice cuts through (schema, API, UI, tests), the order to take them in, and how to verify each step landed. Name the seams the tests go through and the prior art in the codebase worth imitating.

## Interfaces

- **Consumes:** what this ticket uses from existing code or from the tickets that block it, by symbol name with its parameter and return types. For a blocker's symbol, name the ticket.
- **Produces:** what later tickets rely on, by symbol name with its parameter and return types.

An implementer sees only its own ticket: this section is how it learns the names and types its neighbours use. Two tickets that disagree here are caught before the build starts, and the modules named here decide which tickets can share a working tree.

## Verification

The seam each acceptance criterion is tested through and the observable result that proves it, so a reviewer can tick every criterion off against a test.

## Acceptance criteria

- [ ] Observable behaviour 1: outcomes, not implementation steps restated
- [ ] Observable behaviour 2

</issue-template>

Membership and blocking are not written into the body (no `## Blocked by`, `## Sub-Issues` or parent section): the parent relation and the `blocked-by` dependencies are native, render on the issue by themselves, and a hand-written copy drifts and then lies.

<epic-template>

Title: `[Epic] <what the whole thing delivers>`

**TL;DR:** one or two sentences on what is being built and why.

## What this epic delivers

The end state, from the user's perspective. What is true once every child is closed.

## Decisions taken during planning

The choices that shaped the breakdown and the reason each won. This is the part that evaporates otherwise: the tickets record what to build, never why it is shaped that way.

## Shape of the work

The waves: which tickets can be built at the same time, wave by wave, and the longest chain with the reason it cannot be shorter.

## Global Constraints

The project-wide values every ticket must keep, one line each with the exact value. When the epic is the spec issue, this is the spec's own section; otherwise write it here. `/meyden-devflow:implement` copies it verbatim into every implementer and reviewer prompt.

</epic-template>

The tickets themselves are not listed in the epic body; they are its native sub-issues, and GitHub renders the list with a progress bar. A ticket added later is attached with `--add-sub-issue`, not written into the body.

In both templates, avoid specific file paths or code snippets: they go stale fast; name modules, interfaces and symbols instead. Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

### 7. Hand over

Send a PushNotification that the tickets are published, then report to the user:

- each ticket with its link, whether it is kept, revised or new, what blocks it, and what it delivers
- how many tickets can start at once, and the longest chain
- the points you decided because the spec left them open
- every ticket already in progress that you revised or made obsolete, since someone is building against its old text
- the superseded tickets still open, for the user to close

End by telling the user to `/clear` and run `/meyden-devflow:implement <epic>`: it builds the epic with several agents at once and comes back with a pull request. For a single ticket, `/meyden-devflow:implement <ticket>`.
