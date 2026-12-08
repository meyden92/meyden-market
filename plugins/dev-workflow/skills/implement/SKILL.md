---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

## Project rules

!`bash "${CLAUDE_PLUGIN_ROOT}/scripts/lib/context.sh" implement "${CLAUDE_PROJECT_DIR}"`


Implement the work described by the user in the spec or tickets, committing to the current branch.

## How to build

Every implementer (you, or a subagent you start) builds the same way:

- Call the Skill tool with "dev-workflow:tdd" where possible, at pre-agreed seams.
- Run typechecking regularly, single test files regularly, and the full test suite once at the end.
- Keep the RED and GREEN output of each test cycle: it is the evidence the review reads.
- Commit to the current branch.

## A single ticket

Implement it in this conversation, then call the Skill tool with "dev-workflow:code-review" to review the work and fix what it raises. Before you call the ticket done, run the full test suite fresh and read its output: a result from earlier in the session, or a subagent's word, does not count.

## A spec with tickets

An epic's tickets are not a list of steps. They form a **task graph**: each ticket's blocking edges say what must land first, so there is always a **frontier** of tickets whose blockers are all done.

### Who decides what

The user approved the spec and the ticket breakdown before this run, and the pull request is the next place they look. Between the two, run the whole epic yourself. Invoking this skill is the user's request for the writes the run makes: status labels and ruling comments on the epic's issues, pushing the epic branch, and opening its pull request.

Stop and ask only for:

1. an irreversible or destructive operation;
2. a security-sensitive action (credentials, permissions, production data);
3. a side effect outside the epic branch: a merge, a push to any other branch, closing an issue, a write to another repository;
4. a defect that leaves every path forward a guess.

Everything else is a **ruling**: an unclear ticket, a ticket that contradicts the spec (the spec wins), a defect in the plan, a finding still open when the fix loop hits its cap. Decide it, write `Ruling: <what you decided> — <why> — <what it costs if wrong>` to the ledger, post the same line as a comment on the issue it concerns (the epic for rulings that span tickets), and keep going. A wrong ruling costs rework the user can see in the pull request; a run parked on a question costs their day.

A ticket that stays blocked after its escalation (see [fix-loop.md](fix-loop.md)) is parked: ledger `Ticket #<t>: blocked — <reason>`, comment the reason on the ticket, and continue with the frontier tickets that do not depend on it. Stop only when no unblocked ticket is left.

### Workspace and ledger

Conversation memory does not survive compaction; the ledger does. Every artifact of the run lives in one directory inside the repository's git directory, so it is never committed and every worktree of the repository sees it. Resolve it once:

```
git rev-parse --path-format=absolute --git-common-dir    # → <git-dir>; W = <git-dir>/dev-workflow/epic-<epic>
```

Shell variables and the current directory do not survive between Bash calls: write the absolute path of `W`, and every sha (BASE, FIX_BASE, the merge base), literally into each command that needs it.

`W/ledger.md` is the record; `W/notes/` holds exploration notes; per ticket, `W/ticket-<t>-brief.md`, `W/ticket-<t>-report.md` and the review packages `W/ticket-<t>-review-<r>.diff`.

The ledger is append-only, one event per line. Append with a quoted heredoc that names the file, so quotes and apostrophes in a ruling survive:

```
cat >> <W>/ledger.md <<'EOF'
Ruling: …
EOF
```

After each such command the dev-workflow mod reads the ledger and shows the run's progress under the prompt, so keep the line shapes exact:

```
# Ledger: epic #<epic>
Tickets: #<t> #<t> …
Baseline: green | red (<failing tests>)
Preflight: #<a> ↔ #<b>: <what one produces, what the other consumes> — <ok | conflict>
Ruling: <what you decided> — <why> — <what it costs if wrong>
Ticket #<t>: start (base <sha7>, implementer <model>)
Ticket #<t>: fix round <r>/5 (base <sha7>, <x> addressed, <y> open)
Ticket #<t>: minor: <one-liner>
Ticket #<t>: parked: <finding> — Ruling: <why the code stands>
Ticket #<t>: blocked — <reason>
Ticket #<t>: complete (commits <a7>..<b7>, review clean | <k> parked)
Final: <n> findings, fix wave <a7>..<b7>
Finished: PR #<n>
Stopped: <reason>
```

**The ledger is the frontier's source.** On GitHub a ticket counts as unblocked only once its blockers are closed, and this run closes nothing. A ticket is done for this run when the ledger has its `complete` line; its blockers are done when each has a `complete` line. Read the edges from the tickets' `blocked_by` links (`meyden-gh graph <epic>` shows them), not the open/closed state.

### Subagents

- Start every subagent with a fresh context window and **always set its model** (see Models). An omitted model inherits the session's, usually the most expensive.
- Implementers run **one at a time**: they share one branch and one working tree, so two at once would build on each other's half-finished changes. Read-only work (exploration, the two axes of the final code-review) may run in parallel.
- Hand everything over as files: the brief, the report, the diff. A dispatch names the files and adds only what they cannot hold; it never carries the history of earlier tickets.
- Subagents do not start subagents. The review comes from you, after the report.
- The dispatch prompts are in [prompts.md](prompts.md). Use them as written, with these placeholders:

| Placeholder | Value |
|---|---|
| `[EPIC]`, `[T]` | the epic's and the ticket's issue numbers; for a batch, `[T]` is the numbers joined with `-` in file names (`41-42-43`) and listed in the text |
| `[REPO_DIR]` | the absolute path of the working tree the run builds in (the worktree, or the checkout) |
| `[BRANCH]` | `epic/<epic>-<slug>` |
| `[W]` | the absolute workspace path |
| `[GLOBAL_CONSTRAINTS]` | the spec's Global Constraints section, verbatim |
| `[R]`, `[OPEN_FINDINGS]` | the fix round, and the open findings pasted verbatim |

### Models

| Role | Model |
|---|---|
| Brief writer | `sonnet`; `opus` when the ticket needs design judgement across modules |
| Implementer, brief with complete test code, 1–2 files | `sonnet` |
| Implementer, integration across several files or design left open | `opus` |
| Ticket reviewer | `sonnet`; `opus` for concurrency, security, data migrations, public API changes, or a diff over ~400 lines |
| Re-review of a fix | `sonnet` |
| Fix rounds 4–5 | one tier above the implementer that got stuck; `opus` at least |
| Final fix wave | `opus` |

### The run

1. **Read the epic.** Read the epic, its spec (the epic body or the spec issue it links) and its tickets until you can name the task graph. The epic's native sub-issues are the tickets and each ticket's `blocked_by` links are the edges. Find the spec's **Global Constraints** and **Review Focus** sections and each ticket's **Interfaces** and **Verification** sections by meaning, since a project may write them in its own language: the constraints go verbatim into every brief and review. The **base branch** is the integration branch the project rules name, otherwise the remote's default branch (`gh repo view --json defaultBranchRef`).

2. **Open or resume the ledger.** Resolve `W` and `mkdir -p <W>/notes`. When `<W>/ledger.md` exists, this is a resume: a ticket with a `complete` or `blocked` line is settled; a ticket with a `start` line and neither resumes at its last recorded fix round, its brief and report still in `W`; commits on the branch without a `complete` line have not been reviewed yet. Otherwise create the ledger with its first two lines (`# Ledger: epic #<epic>`, `Tickets:` with every open ticket).

3. **Set up the working tree.** The branch is `epic/<epic>-<slug>`, the slug taken from the epic's title. Run `git fetch origin` first.
   - **Worktree or checkout.** When the project rules set `worktree: always` or `worktree: never`, follow them. Otherwise ask once, on a fresh ledger only and before anything else runs, in the interview's question format: (1) a worktree for this run, (2) a worktree always, which you record as `worktree: always` in `.claude/skill-context/dev-workflow/implement/CONTEXT.local.md`, (3) the current checkout. Recommend 1. This is the run's only question.
   - **Worktree.** When `git worktree list` shows the epic branch checked out somewhere, work there: enter it with the EnterWorktree tool and its `path` when it is a worktree, or use the checkout as it is when it is the user's main checkout. Otherwise, from the repository root, make sure `.claude/worktrees/` is ignored (`git check-ignore -q .claude/worktrees/x`; if not, append `.claude/worktrees/` to the file `git rev-parse --git-path info/exclude` names), then create the worktree: `git worktree add .claude/worktrees/epic-<epic> epic/<epic>-<slug>` for an existing branch, `git worktree add -b epic/<epic>-<slug> .claude/worktrees/epic-<epic> origin/<base>` for a new one. Switch the session into it with the EnterWorktree tool and its `path`. The user's own checkout stays untouched.
   - **Checkout.** Switch to the branch, creating it from `origin/<base>` when it does not exist. Uncommitted changes found on it belong to the first unfinished ticket; its implementer continues from them.
   - **Baseline** (fresh ledger only). Install dependencies the way the project's README or scripts say, run the full test suite once, and write the `Baseline:` line. Tests red at baseline are not the run's doing: they never block a ticket, and the pull request names them.

4. **Preflight** (fresh ledger only). Read every open ticket's Interfaces and Verification. Write one `Preflight:` line for every pair of tickets that share a module or interface, and one for every ticket whose own text disagrees with itself or with the Global Constraints. Rule on every conflict before the first ticket. When the tickets need exploration (relevant code, external docs), run exploration subagents first, in parallel, writing their notes to `<W>/notes/`.

5. **Walk the frontier, one ticket at a time.** Several small tickets that make the same kind of edit may go to one brief writer, one implementer and one review as a batch, still with one commit per ticket and one `start` and `complete` line per ticket. For each ticket (or batch):
   1. **Brief.** Dispatch the brief writer. It reads the ticket and the code as it stands now, after the tickets before it landed, and writes `<W>/ticket-<t>-brief.md`: exact files, steps with test commands and expected output, the exact signatures of the interfaces it consumes and produces. Rule on any open question it returns.
   2. **Implement.** Record BASE (`git rev-parse HEAD`), pick the implementer's model from the brief's recommendation and the table above, write the `start` line, and dispatch the implementer. Keep its agent id: fix rounds 1–3 resume it.
   3. **Handle the report.** `DONE` goes on to verification; any other status, see [fix-loop.md](fix-loop.md).
   4. **Verify.** Do not trust the report. Confirm the `Refs #<t>` commit is in `git log <BASE>..HEAD`, run the tests the report names fresh, and read the output.
   5. **Review.** Write the review package without reading it into your context: `{ git log --oneline <BASE>..HEAD; git diff --stat <BASE>..HEAD; git diff -U10 <BASE>..HEAD; } > <W>/ticket-<t>-review-0.diff`. Dispatch the ticket reviewer. Resolve each "⚠️ cannot verify from diff" item yourself; a real gap counts as a spec ❌.
   6. **Fix loop.** On spec ❌, any Critical or Important finding, or a confirmed ⚠️ gap, read [fix-loop.md](fix-loop.md) and follow it; read it again before every round. Minor findings go to the ledger as `minor` lines and never enter the loop.
   7. **Complete.** Write the `complete` line, then recompute the frontier from the ledger.

6. **Final review.** Run the full suite fresh. Call the Skill tool with "dev-workflow:code-review" with the fixed point `origin/<base>` and the epic's issue number as the spec. Merge its findings with the ledger's `minor` and `parked` lines into one fix list, deciding which minors are worth fixing now (a ruling for each you drop), write it to `<W>/final-findings.md`, record FIX_BASE, and dispatch **one** fix subagent with the fix-wave prompt. Write its diff to `<W>/final-review-1.diff` the way step 5 writes a review package (FIX_BASE..HEAD), run one re-review with the final files, rule on what it leaves open, and write the `Final:` line. There is no second fix wave.

7. **Pull request.** Push the branch and open a pull request to the base branch through `github-flow:github`, following its PR template. After its last section add one more, headed in the project's language (`## Rulings` / `## Entscheidungen während der Umsetzung`), listing every `Ruling:` line of the ledger in order with what it costs if wrong, then the parked findings, the blocked tickets and any tests red at baseline. That section is the only place the decisions you took on the user's behalf reach them. Move the epic and every completed ticket to the testing status (`meyden-gh issue status <n> testing`; when the project has no label for that stage, skip it). Do not merge and do not close any issue. Write `Finished: PR #<n>`, leave the worktree in place (the user iterates on review feedback there), and send a PushNotification: the PR number, how many tickets landed and how many rulings to read.

When the run stops early (one of the four stop reasons, or no unblocked ticket left), write `Stopped: <reason>`, send a PushNotification that leads with what the user has to decide, and ask it.

**Done when** every ticket in the task graph has a `complete` or `blocked` line, the full test suite passes apart from tests red at baseline, every review finding is fixed or carries a ruling, and the pull request is open with every ruling listed.
