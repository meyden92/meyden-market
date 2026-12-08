# Dispatch prompts

The five prompts an epic run sends to its subagents. Fill the `[PLACEHOLDERS]` from the table in [epic.md](epic.md), set the model from its Models table, and send the rest as written. A dispatch adds only what the files cannot hold: an interface or decision from an earlier ticket, your resolution of an ambiguity; the ticket's files carry everything else.

## Brief writer

```
description: "Brief ticket #[T]"
prompt: |
  Write the implementation brief for ticket #[T] of epic #[EPIC] in [REPO_DIR]. Another agent
  implements from your brief alone, so it must hold every decision it needs.

  Read: the ticket (`gh issue view [T] --json title,body`), the epic's Global Constraints
  below, the exploration notes in [W]/notes/ if any, and the code the ticket touches as it
  stands now on this branch. Earlier tickets have landed; build on what they produced.

  Global Constraints:
  [GLOBAL_CONSTRAINTS]

  Write [W]/ticket-[T]-brief.md with:
  - Files: each file to create or change, and what it is responsible for.
  - Interfaces: what the ticket consumes from code already on the branch and what it
    produces for later tickets, with exact names, parameter and return types.
  - Steps, one action with a checkable result each: write the failing test (the test code,
    or the exact behaviour it pins), run it with <command> expecting <failure>, implement,
    run it expecting a pass, commit with a message ending `Refs #[T]`. Put the tests at the
    seams the ticket's Verification section names.
  - Every acceptance criterion and Review Focus item the ticket owns, each mapped to the test
    that proves it.

  Your output is the brief alone; the build and its review are other agents' work.

  Reply with no more than 10 lines: the brief path; the files touched; whether the brief holds
  complete test code; the implementer model you recommend (sonnet when the brief leaves no
  design choice and touches 1-2 files, otherwise opus); every point where the ticket was
  unclear or contradicted the spec, with the reading you chose.
```

## Implementer

```
description: "Implement ticket #[T]"
prompt: |
  You implement ticket #[T] of epic #[EPIC] in [REPO_DIR], on branch [BRANCH].

  Read your brief first: [W]/ticket-[T]-brief.md. It is your requirements, with the exact
  values to use verbatim.
  [ONE LINE ON WHERE THIS TICKET FITS; ANY RULING OR INTERFACE THE BRIEF CANNOT KNOW]

  Global Constraints:
  [GLOBAL_CONSTRAINTS]

  1. Move ticket #[T] to the doing status: `meyden-gh issue status [T] doing`. When the
     project has no label for that stage the command refuses; go on without it.
  2. Build it test first, following the brief's steps: call the Skill tool with
     "dev-workflow:tdd" for the rules of the loop. Run typechecking and the focused test while
     you work, and the full suite once before you commit.
  3. Commit with a message ending `Refs #[T]` (for a batch, one commit per ticket, each with
     its own number).
  4. Read your own diff once before you report: everything in the brief done, nothing beyond
     it, names that say what things do, the codebase's existing patterns followed.

  Do all of this yourself, in this context. The review is already scheduled after your report,
  so a reviewer or helper you start would only duplicate it.

  If the brief needs a design decision it does not make, or you have read file after file
  without getting clearer, stop and report BLOCKED or NEEDS_CONTEXT: an honest escalation
  costs less than unsure work.

  Write your full report to [W]/ticket-[T]-report.md: what you built, files changed, the RED
  and GREEN evidence (command, relevant output) for each test cycle, the full-suite result,
  and any concern.

  Then reply with no more than 15 lines:
  - Status: DONE | DONE_WITH_CONCERNS | NEEDS_CONTEXT | BLOCKED
  - Commits (short sha and subject)
  - One line of test result, e.g. "14/14 passing, output clean"
  - Concerns, if any; for NEEDS_CONTEXT or BLOCKED, exactly what you need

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

  Requirements: [W]/ticket-[T]-brief.md
  Global Constraints that bind this ticket:
  [GLOBAL_CONSTRAINTS]
  The implementer's report (claims, not facts): [W]/ticket-[T]-report.md
  The diff: [W]/ticket-[T]-review-0.diff (commit list, stat, full diff with context)

  Read the diff file once; it is your view of the change. Look at code outside it only to
  check a concrete risk you can name (a changed contract, shared state), and name the risk and
  what you checked. Your review is read-only on the working tree, the index and the branch,
  and you do it yourself, in this context.

  The report's test runs are the evidence for this code. Run a focused test only when the code
  raises a doubt no reported run answers. Warnings or noise in the reported test output are findings.
  A rationale in the report ("kept simple on purpose") does not lower a finding's severity.

  Part 1, spec compliance, against the brief and the constraints:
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
  brief mandates that this rubric calls a defect is Important, labelled "brief-mandated".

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

For a ticket's fix round, `[REQUIREMENTS]` is `[W]/ticket-[T]-brief.md`, `[REPORT_FILE]` is `[W]/ticket-[T]-report.md` and `[DIFF_FILE]` is `[W]/ticket-[T]-review-[R].diff`. For the final fix wave they are `[W]/final-findings.md`, `[W]/final-report.md` and `[W]/final-review-1.diff`.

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
  You fix the findings of the whole-branch review of epic #[EPIC] in [REPO_DIR], on branch
  [BRANCH]. Every ticket has landed; this is the one fix pass before the pull request.

  Findings to fix: [W]/final-findings.md
  Global Constraints:
  [GLOBAL_CONSTRAINTS]

  Check each finding against the code before you act on it. Fix what is right, one finding at a
  time: for a behaviour change, a failing test first (call the Skill tool with
  "dev-workflow:tdd"), then the fix. Where a finding is wrong for this codebase, say why with
  evidence instead of complying. Run typechecking and the tests covering each change, and the
  full suite once at the end.

  Commit per finding or per group of related findings, each message ending `Refs #<ticket>` for
  the ticket the code belongs to, or `Refs #[EPIC]` when it spans tickets.

  Do all of this yourself, in this context.

  Write your report to [W]/final-report.md: per finding, fixed (commit, covering tests, command,
  output) or contested (reason). Then reply with no more than 15 lines: status (DONE |
  DONE_WITH_CONCERNS | BLOCKED), commits, one line of test result, concerns.
```
