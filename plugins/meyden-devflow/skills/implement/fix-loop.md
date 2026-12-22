# Fix loop and reports

Part of an epic run ([epic.md](epic.md)). It holds the cap, the escalation and the ledger line each round writes. Re-read it after a compaction.

## A report that is not DONE

- **DONE_WITH_CONCERNS:** read the concerns. One about correctness or scope is settled before the review, as a ruling or by resuming the implementer; an observation ("this file is getting large") goes to the review as it is.
- **NEEDS_CONTEXT:** give the missing context and resume the implementer. When it waits for a file a neighbour is changing in the same tree, resume it after the neighbour's commit; when that would take long, move it to a slot with the changes it has.
- **BLOCKED:** something has to change before it runs again:
  1. a context problem: give the context, resume the same implementer;
  2. it needs more reasoning: a fresh implementer one model tier up;
  3. the ticket is too big: rule on a split, then implement the parts under the ticket's own number, side by side where they are independent;
  4. the ticket or spec is wrong: rule on the correction, ledger it, and carry it in the next dispatch.

  Each retry changes the context, the model or the ticket. When none of the four helps, the ticket is blocked: `Ticket #<t>: blocked — <reason>`, a comment on the ticket, and the run continues with the tickets that do not depend on it.

## Before the loop

- **Minor findings** go to the ledger, one `Ticket #<t>: minor: <one-liner>` line each, and stay out of the loop. The final review decides which of them get fixed.
- **Ticket-mandated findings**, and any finding that conflicts with what the ticket or spec requires, are yours to rule on with the spec as the authority. Ledger the ruling before you act on it; a fix that contradicts the ticket is dispatched only with its ruling.

Everything else is an open finding and enters the loop.

## A round

A round is one fix dispatch plus a check of its result. Five rounds at most per ticket.

- **Rounds 1–3:** resume the original implementer with SendMessage, the open findings pasted verbatim. Its context still holds the ticket, the code and its own choices.
- **Rounds 4–5:** a fresh implementer one model tier up, with the ticket number, the report file, the open findings and this line: "A prior implementer attempted this ticket <n> times; you own it now. Read the report file for what was tried."

Every round:

1. Bring the ticket's tree up to date: in a slot, `git merge --ff-only epic/<epic>-<slug>`. A slot that already went to another ticket is replaced by whichever tree the modes allow now.
2. The implementer fixes, re-runs the covering tests and appends a fix report. Check that the fix report holds the covering tests, the command and the output.
3. Integrate the fix like the ticket itself (step 5.3 in [epic.md](epic.md)), with its own `integrated` line. Write the round's review package and read the fix diff. Dispatch the re-review prompt with the still-open findings only when the fix report contests a finding or the fix diff is over ~100 lines.
4. NOT ADDRESSED findings and new Critical or Important breakage in the fix diff stay open. "Outside scope" observations become `minor` lines.
5. Write `Ticket #<t>: fix round <r>/5 (<x> addressed, <y> open)`.

Every fix goes through an implementer: your context stays free for coordination.

## The cap

When round 5 still leaves findings open, stop dispatching and rule on each one. You hold the spec and the cross-ticket context the reviewer lacks.

- **The reviewer is wrong, or the point is contestable:** `Ticket #<t>: parked: <finding> — Ruling: <why the code stands>`.
- **Real, but nothing later builds on it:** park it the same way, saying it is real and deferred.
- **Real and load-bearing** (a later ticket builds on it, or it shows the plan is wrong): rule on the smallest change that unblocks the dependent tickets, ledger it as a `Ruling:` line, and carry it into the next dispatch. When no such change exists, the ticket is blocked.

Rule only at the cap. Ruling earlier to end a loop is skipping the review under another name. Every ruling is a ledger line; a finding dropped without one is a decision made in secret.

Then write the `complete` line with the number of parked findings.
