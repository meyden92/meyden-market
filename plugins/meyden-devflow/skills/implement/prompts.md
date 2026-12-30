# Dispatch prompts

The four prompts an epic run sends to its subagents. Fill the `[PLACEHOLDERS]` from the table in [epic.md](epic.md), set the model from its Models table, and send the rest as written. A dispatch adds only what the files cannot hold: an interface or decision from an earlier ticket, your resolution of an ambiguity; the ticket's files carry everything else.

## Implementer

```
description: "Implement ticket #[T]"
prompt: |
  You implement ticket #[T] of epic #[EPIC] in [REPO_DIR], on branch [BRANCH]. Every file you
  change and every command you run is inside that directory; start each command with a `cd`
  into it.

  Read ticket #[T] first (`gh issue view [T] --json title,body`) and the code it touches as it
  stands now on this branch. The ticket is your requirements, with the exact values to use
  verbatim.
  [ONE LINE ON WHERE THIS TICKET FITS; ANY RULING OR INTERFACE THE TICKET CANNOT KNOW]

  Exploration notes to read before the code:
  [NOTES]
  Each describes the code at the commit it names. Where the code has moved on, the code counts.

  Built at the same time by others:
  [NEIGHBOURS]
  Keep your changes to code they also touch small and local, so both merge. Where a neighbour
  builds in this same directory, its uncommitted changes are in your `git status`: leave them
  alone, and when you need a file it has changed, stop and report NEEDS_CONTEXT with the file.

  Tests that need a lock, because only one run at a time can use what they use:
  [LOCKS]

  Global Constraints:
  [GLOBAL_CONSTRAINTS]

  1. Move ticket #[T] to the doing status: `meyden-gh issue status [T] doing`. When the
     project has no label for that stage the command refuses; go on without it.
  2. Build it test first, at the seams the ticket's Verification section names: call the Skill tool with
     "meyden-devflow:tdd" for the rules of the loop. Run typechecking and the focused test while
     you work, and all tests of the modules you changed before you commit. The full suite runs
     after your work is integrated.
  3. Commit your own files by name (`git add <files>`, then `git commit -- <files>`) with a message ending `Refs #[T]` (for a batch, one commit per ticket, each with
     its own number).
  4. Read your own diff once before you report: everything in the ticket done, nothing beyond
     it, names that say what things do, the codebase's existing patterns followed.

  Do all of this yourself, in this context. The review is already scheduled after your report,
  so a reviewer or helper you start would only duplicate it.

  If the ticket needs a design decision it does not make, or you have read file after file
  without getting clearer, stop and report BLOCKED or NEEDS_CONTEXT: an honest escalation
  costs less than unsure work.

  Write your full report to [W]/ticket-[T]-report.md: what you built, files changed, the RED
  and GREEN evidence (command, relevant output) for each test cycle, the result of the last
  test run, each acceptance criterion and Review Focus item the ticket owns with the test that proves
  it, any concern, and any friction: what about the environment cost you a retry, a workaround
  or a wrong assumption, with the fact that would have prevented it.

  Then reply with no more than 15 lines:
  - Status: DONE | DONE_WITH_CONCERNS | NEEDS_CONTEXT | BLOCKED
  - Commits (short sha and subject)
  - One line of test result, e.g. "14/14 passing, output clean"
  - Concerns, if any; for NEEDS_CONTEXT or BLOCKED, exactly what you need
  - Friction, one line each, if any

  When you are resumed with review findings: check each finding against the code before you
  act on it. Fix what is right, one finding at a time, re-running the tests that cover the
  changed code. Where a finding is wrong for this codebase, say why with evidence (a test, a
  call site) instead of complying. Append a fix report to the same report file (what changed,
  the covering tests, the command, the output, and any finding you contest with its reason),
  commit with `Refs #[T]`, and reply with the same short contract.
```

## Ticket reviewer

```
description: "Review ticket #[T]"
prompt: |
  You review one ticket's implementation: first whether it matches its requirements, then
  whether it is well built. A whole-branch review happens separately at the end.

  Requirements: ticket #[T] (`gh issue view [T] --json title,body`)
  Global Constraints that bind this ticket:
  [GLOBAL_CONSTRAINTS]
  The implementer's report (claims, not facts): [W]/ticket-[T]-report.md
  The diff: [W]/ticket-[T]-review-0.diff (commit list, stat, full diff with context)
  The code: [REPO_DIR]. Other tickets are being built and land there while you review; judge
  only what the diff changes.

  Read the diff file once; it is your view of the change. Look at code outside it only to
  check a concrete risk you can name (a changed contract, shared state), and name the risk and
  what you checked. Your review is read-only on the working tree, the index and the branch,
  and you do it yourself, in this context.

  The report's test runs are the evidence for this code. Run a focused test only when the code
  raises a doubt no reported run answers. Warnings or noise in the reported test output are findings.
  A rationale in the report ("kept simple on purpose") does not lower a finding's severity.

  Part 1, spec compliance, against the ticket and the constraints:
  - Missing: a requirement skipped, partial, or claimed without being built
  - Extra: behaviour nobody asked for
  - Misunderstood: the right thing built the wrong way
  A requirement you cannot judge from this diff (it lives in unchanged code or spans tickets)
  is a ⚠️ item, not a reason to search the codebase.

  Part 2, quality: behaviour that is wrong or fragile, swallowed errors, tests that assert
  nothing or test mocks instead of behaviour, verbatim duplication of logic, names that hide
  what code does, files that grew past one responsibility.

  Severity: Critical breaks behaviour or data. Important means the ticket cannot be trusted
  until fixed, or damage you would block a merge over. Everything else is Minor. Something the
  ticket mandates that this rubric calls a defect is Important, labelled "ticket-mandated".

  Reply with the report itself, every finding with file:line:
  ### Spec compliance
  ✅ compliant | ❌ <findings>
  ⚠️ cannot verify from diff: <items, and what the controller should check>
  ### Findings
  #### Critical
  #### Important
  #### Minor
  ### Verdict
  Approved | Needs fixes, with one sentence why
```

## Re-review

For a ticket's fix round, `[REQUIREMENTS]` is ticket #[T] (`gh issue view [T] --json title,body`), `[REPORT_FILE]` is `[W]/ticket-[T]-report.md` and `[DIFF_FILE]` is `[W]/ticket-[T]-review-[R].diff`. For the final fix wave they are `[W]/final-findings.md`, `[W]/final-report.md` and `[W]/final-review-1.diff`.

```
description: "Re-review [T], round [R]"
prompt: |
  You check whether a fix addressed the findings of an earlier review, and only that.

  Findings to check:
  [OPEN_FINDINGS]

  Requirements: [REQUIREMENTS]
  The implementer's report, with its fix report at the end: [REPORT_FILE]
  The fix diff: [DIFF_FILE]

  For each finding: ADDRESSED or NOT ADDRESSED, with file:line. When the fix report contests a
  finding, judge the evidence it gives: ADDRESSED if it holds, NOT ADDRESSED with your reason if
  it does not. Report new Critical or Important breakage inside the fix diff. Anything you
  notice outside the fix diff goes under "Outside scope" and never counts as open.

  Your check is read-only, and you do it yourself. Reply with the verdict list only.
```

## Fix wave

```
description: "Fix the final review findings of epic #[EPIC]"
prompt: |
  You fix findings of the whole-branch review of epic #[EPIC] in [REPO_DIR], on branch
  [BRANCH]. Every ticket has landed; this is the one fix pass before the pull request. Every
  file you change and every command you run is inside that directory.

  Your findings, from [W]/final-findings.md: [GROUP]
  Fixed at the same time by others: [NEIGHBOURS]
  Commit your own files by name, and leave uncommitted changes that are not yours alone.
  Tests that need a lock: [LOCKS]
  Global Constraints:
  [GLOBAL_CONSTRAINTS]

  Check each finding against the code before you act on it. Fix what is right, one finding at a
  time: for a behaviour change, a failing test first (call the Skill tool with
  "meyden-devflow:tdd"), then the fix. Where a finding is wrong for this codebase, say why with
  evidence instead of complying. Run typechecking and the tests covering each change. The full
  suite runs after all fixes are integrated.

  Commit per finding or per group of related findings, each message ending `Refs #<ticket>` for
  the ticket the code belongs to, or `Refs #[EPIC]` when it spans tickets.

  Do all of this yourself, in this context.

  Append your report to [W]/final-report.md: per finding, fixed (commit, covering tests, command,
  output) or contested (reason). Then reply with no more than 15 lines: status (DONE |
  DONE_WITH_CONCERNS | BLOCKED), commits, one line of test result, concerns.
```
