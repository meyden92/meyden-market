# Running an epic

Part of `implement`, for a spec with tickets. An epic's tickets are not a list of steps. They form a **task graph**: each ticket's blocking edges say what must land first, so there is always a **frontier** of tickets whose blockers have all landed on the epic branch. The run builds the frontier side by side; its length is set by the longest chain of tickets, not by their number.

## Who decides what

The user approved the spec before this run, `to-tickets` cut it into tickets on its own, and the pull request is the next place they look. Between the two, run the whole epic yourself. Invoking `implement` is the user's request for the writes the run makes: status labels and ruling comments on the epic's issues, pushing the epic branch, and opening its pull request.

Stop and ask only for:

1. an irreversible or destructive operation;
2. a security-sensitive action (credentials, permissions, production data);
3. a side effect outside the epic branch: a merge, a push to any other branch, closing an issue, a write to another repository;
4. a defect that leaves every path forward a guess.

Everything else is a **ruling**: an unclear ticket, a ticket that contradicts the spec (the spec wins), a defect in the plan, a finding still open when the fix loop hits its cap. Decide it, write `Ruling: <what you decided> — <why> — <what it costs if wrong>` to the ledger, post the same line as a comment on the issue it concerns (the epic for rulings that span tickets), and keep going. A wrong ruling costs rework the user can see in the pull request; a run parked on a question costs their day.

A ticket that stays blocked after its escalation (see [fix-loop.md](fix-loop.md)) is parked: ledger `Ticket #<t>: blocked — <reason>`, comment the reason on the ticket, and carry on with the frontier tickets that do not depend on it. Work it left in a slot is committed on the ticket's own branch, which stays; work it left in the epic tree goes into a named `git stash` of its files, so the tree is free for the next ticket. Stop only when no unblocked ticket is left.

## Workspace and ledger

The ledger survives compaction; your memory of the run does not. Every artifact of the run lives in one directory inside the repository's git directory, so it stays out of commits and every worktree of the repository sees it:

```
git rev-parse --path-format=absolute --git-common-dir    # → <git-dir>; W = <git-dir>/meyden-devflow/epic-<epic>
```

Each Bash call starts with a fresh shell, so write the absolute path of `W` and every sha literally into each command that needs it.

`W/ledger.md` is the record; `W/notes/` holds exploration notes, one file per topic, each starting with the commit it was read at; per ticket, `W/ticket-<t>-report.md` and its review packages.

A **review package** is a diff written to a file for a reviewer, so it never passes through your context. It holds the commits the ticket landed since the last review, named one by one, because commits of other tickets lie between them: `{ git show --no-patch --oneline <sha…>; git show --stat --format=%h <sha…>; git show -U10 <sha…>; } > <file>`. A ticket's first review is `W/ticket-<t>-review-0.diff`, fix round `<r>` is `W/ticket-<t>-review-<r>.diff`.

The ledger is append-only, one event per line. Append with a quoted heredoc that names the file, so quotes and apostrophes in a ruling survive:

```
cat >> <W>/ledger.md <<'EOF'
Ruling: …
EOF
```

After each such command the meyden-devflow mod reads the ledger and shows the run's progress under the prompt, so keep the line shapes exact:

```
# Ledger: epic #<epic>
Tickets: #<t> #<t> …
Baseline: green | red (<failing tests>)
Setup: <commands that make a fresh worktree ready to build and test>
Exclusive: <port, database, container or device> — <the tests that use it>
Preflight: #<a> ↔ #<b>: <what one produces, what the other consumes> — <ok | conflict>, <shared | worktree | serial>
Ruling: <what you decided> — <why> — <what it costs if wrong>
Friction: #<t>: <what cost a retry, a workaround or a wrong assumption> — <the fact that would have prevented it>
Ticket #<t>: start (base <sha7>, <epic tree | slot <k>>, implementer <model>)
Ticket #<t>: integrated (<sha7> …)
Ticket #<t>: fix round <r>/5 (<x> addressed, <y> open)
Ticket #<t>: minor: <one-liner>
Ticket #<t>: parked: <finding> — Ruling: <why the code stands>
Ticket #<t>: blocked — <reason>
Ticket #<t>: complete (review clean | <k> parked)
Final: <n> findings, fix wave <a7>..<b7>
Finished: PR #<n>
Stopped: <reason>
```

**The ledger is the frontier's source.** On the tracker a ticket counts as unblocked only once its blockers are closed, and this run leaves every issue open. Here an `integrated` line unblocks the tickets that wait for it, and a `complete` line settles the ticket. Read the edges from the tickets, the way the Epics section of `docs/agents/issue-tracker.md` describes, and the state from the ledger.

## Learnings

`<git-dir>/meyden-devflow/learnings.md` collects, across epics, what runs had to find out about the environment. Nothing loads it, and a run opens it only in step 7, so a fact found again counts as a second, independent sighting. One line per fact, one sighting per epic:

```
- <fact> — #40 2026-12-30 abc1234; #57 2027-01-12 def5678 wrong: <what the run assumed first>
- <fact> — declined 2027-02-03
```

- **Record.** Take the run's `Setup:`, `Exclusive:` and `Friction:` lines. A fact goes in when it will hold for the next epic and neither `CLAUDE.md`, the project rules nor the README states it. Add the sighting to the line about the same thing, and correct that line's fact when this run proved it wrong; otherwise write a new line; leave a `declined` line as it is.
- **Prune.** Remove facts the code has overtaken, facts `CLAUDE.md` states by now, and facts seen in one epic only, more than three months ago.
- **Due** is a fact seen in three epics, or found `wrong` in two. Word each due fact as one line for `CLAUDE.md`, three at most per run, and put them to the user in the sign-off.

## Where a ticket is built

The **epic tree** is the working tree with the epic branch checked out. A **slot** is an extra worktree with a branch of its own; it costs a setup, a cold build and an integration, so a ticket gets one only when it needs the separation. The preflight gives every pair of tickets that can be in progress at the same time one of three modes:

| Mode | When | What it means |
|---|---|---|
| `shared` | They change different files, and neither's half-finished code reaches the other's typecheck, build or tests: separate packages or apps, or tests that load only their own modules | Both build in the epic tree |
| `worktree` | They share a file, or one's half-finished code can turn the other's checks red, as in a single compiled crate | At most one of them builds in the epic tree, the other in a slot |
| `serial` | Both rework the same code, so a merge would mean building one of them twice | One after the other |

Two tickets that each add an entry to the same list, route table or export file are `worktree`: git merges that, or the conflict takes a minute.

A ticket goes into the epic tree when it is `shared` with every ticket building there, or when none is. Otherwise it goes into a free slot. When the project rules set `worktree: never`, there are no slots and `worktree` pairs run one after the other.

**In progress at once:** 4 tickets, or the number the project rules set as `parallel: <n>`. A ticket counts from its `start` line to its `complete` or `blocked` line. Among ready tickets, the one with the longest chain of tickets behind it starts first.

**Setting up a slot.** Slots live at `<root>/.claude/worktrees/epic-<epic>-<k>`, `<root>` being the first entry of `git worktree list`, on the branch `epic/<epic>-t<t>`. Create one with `git worktree add -b epic/<epic>-t<t> <path> epic/<epic>-<slug>`; for the next ticket reuse a free one with `git -C <path> switch -c epic/<epic>-t<t> epic/<epic>-<slug>`, which keeps its build warm. In a new slot, clone from the epic tree what git ignores and the build needs, such as dependencies, build caches and local env files (`cp -Rc` on macOS, `cp -R --reflink=auto` on Linux). Then run the ledger's `Setup:` commands.

**Exclusive resources.** Tests that use a fixed port, a shared database, a container or a device collide across tickets. Where the project lets a run choose its own port or database, give each ticket its own. Otherwise every run of those tests goes through one lock, yours included: `lockf -k <W>/<name>.lock <command>` on macOS, `flock <W>/<name>.lock <command>` on Linux. The wait counts toward the command's timeout, so run them in the background.

## Subagents

- Start every subagent with a fresh context window and **always set its model** (see Models): an omitted model inherits the session's, usually the most expensive.
- Run every subagent **in the background** and dispatch what is ready in one message. When one reports, take its ticket to the next step and fill the free places in the same turn; reviews run beside the building.
- Hand everything over as files: the report, the review package.
- Each subagent does its own task in its own context; the review is a separate dispatch from you, after the report.
- The dispatch prompts are in [prompts.md](prompts.md). Use them as written, with these placeholders:

| Placeholder | Value |
|---|---|
| `[EPIC]`, `[T]` | the epic's and the ticket's issue numbers; for a batch, `[T]` is the numbers joined with `-` in file names (`41-42-43`) and listed in the text |
| `[REPO]` | the full path of the epic's repository on the tracker, `owner/repo` or `group/project` |
| `[READ_TICKET]` | the tool that reads a ticket, copied from "fetch the relevant ticket" in `docs/agents/issue-tracker.md`, such as: the GitHub connector's `issue_read` tool (method `get`) |
| `[REPO_DIR]` | the absolute path of the tree the ticket is built in: the epic tree or its slot |
| `[BRANCH]` | the branch checked out there |
| `[NEIGHBOURS]` | the tickets in progress beside it: number, title, the files or modules each one changes, and whether it builds in the same tree |
| `[NOTES]` | the paths of the exploration notes that bear on the ticket, each with a few words on what it covers, or "none" |
| `[LOCKS]` | each `Exclusive:` line with its lock command, or "none" |
| `[W]` | the absolute workspace path |
| `[GLOBAL_CONSTRAINTS]` | the spec's Global Constraints section, verbatim |
| `[R]`, `[OPEN_FINDINGS]` | the fix round, and the open findings pasted verbatim |
| `[GROUP]` | the findings of the final list this fix subagent owns |

## Models

| Role | Model |
|---|---|
| Implementer, ticket specifies its tests and interfaces, 1–2 files | `sonnet` |
| Implementer, integration across several files or design left open | `opus` |
| Ticket reviewer | `sonnet`; `opus` for concurrency, security, data migrations, public API changes, or a diff over ~400 lines |
| Re-review of a fix | `sonnet` |
| Fix rounds 4–5 | one tier above the implementer that got stuck; `opus` at least |
| Final fix wave | `opus` |

## The run

1. **Read the epic.** Read the epic, its spec (the epic body or the spec issue it links) and its tickets. The Epics section of `docs/agents/issue-tracker.md` says how to read the tickets and the blocking edges between them. Find the spec's **Global Constraints** and **Review Focus** sections and each ticket's **Interfaces** and **Verification** sections by meaning, since a project may write them in its own language. The **base branch** is the integration branch the project rules name, otherwise the remote's default branch (`git ls-remote --symref origin HEAD`).
   **Done when** you can name the task graph, its first frontier, the base branch, and the Global Constraints text.

2. **Open or resume the ledger.** Resolve `W` and `mkdir -p <W>/notes`. When `<W>/ledger.md` exists, this is a resume: a ticket with a `complete` or `blocked` line is settled; one with an `integrated` line and neither goes on at its review or last fix round, its report still in `W`; one with only a `start` line continues in the tree that line names, where its commits and uncommitted changes are. Otherwise create the ledger with its first two lines (`# Ledger: epic #<epic>`, `Tickets:` with every open ticket).

3. **Set up the working tree.** The branch is `epic/<epic>-<slug>`, the slug taken from the epic's title. Run `git fetch origin` first. This step sets up the epic tree.
   - **Worktree or checkout.** When the project rules set `worktree: always` or `worktree: never`, follow them. A session that already runs in a linked worktree uses that one: switch it to the epic branch. Otherwise ask once, on a fresh ledger only and before anything else runs, in the interview's question format: (1) a worktree for this run, (2) a worktree always, which you record as `worktree: always` in `.claude/skill-context/meyden-devflow/implement/CONTEXT.local.md`, (3) the current checkout. Recommend 1. This is the run's only question before the pull request.
   - **Worktree.** When `git worktree list` shows the epic branch checked out somewhere, work there: enter it with the EnterWorktree tool and its `path` when it is a worktree, or use the checkout as it is when it is the user's main checkout. Otherwise, from the repository root, make sure `.claude/worktrees/` is ignored (`git check-ignore -q .claude/worktrees/x`; if not, append `.claude/worktrees/` to the file `git rev-parse --git-path info/exclude` names), then create the worktree: `git worktree add .claude/worktrees/epic-<epic> epic/<epic>-<slug>` for an existing branch, `git worktree add -b epic/<epic>-<slug> .claude/worktrees/epic-<epic> origin/<base>` for a new one. Switch the session into it with the EnterWorktree tool and its `path`; the user's own checkout stays as it was.
   - **Checkout.** Switch to the branch, creating it from `origin/<base>` when it does not exist. Uncommitted changes found on it belong to the first unfinished ticket; its implementer continues from them.
   - **Baseline** (fresh ledger only). Install dependencies the way the project's README or scripts say and write the `Setup:` line. Run the full test suite once in the background, note how long it takes, and write the `Baseline:` line when it ends; the preflight goes on meanwhile. Tests red at baseline belong to the code before the run: they block no ticket, and the pull request names them.

   **Done when** the session builds on the epic branch and the ledger has its `Baseline:` line.

4. **Preflight** (fresh ledger only). Read every open ticket's Interfaces and Verification, and the code far enough to know which files each one changes. Write one `Preflight:` line with its mode for every pair that shares a module or interface or can be in progress at the same time (tickets that all stand in the same mode to each other may share a line), one for every ticket whose own text disagrees with itself or with the Global Constraints, and the `Exclusive:` lines. An edge whose ticket uses nothing its blocker produces is a conflict: rule it away and start the ticket earlier. When the tickets need exploration (relevant code, external docs), run exploration subagents in parallel, writing their notes to `<W>/notes/`, and hand each implementer the ones that bear on its ticket.
   **Done when** every such pair has its mode and every conflict has a ruling.

5. **Build the frontier.** Start every ready ticket that has a place, then react to each report as it comes. Several small tickets that make the same kind of edit may go to one implementer and one review as a batch when more tickets are ready than there are places, still with one commit and one line of each kind per ticket. For each ticket (or batch):
   1. **Implement.** Choose its tree, record BASE (`git rev-parse HEAD` there), pick the implementer's model from the table above, write the `start` line, move the ticket to the doing status, and dispatch the implementer with the ticket number, the Global Constraints and any ruling or interface from an earlier ticket that the ticket text cannot know. It reads the ticket and the code as it stands now, builds test-first, commits and writes `<W>/ticket-<t>-report.md`. Keep its agent id: fix rounds 1–3 resume it.
   2. **Handle the report.** `DONE` goes on to integration; any other status, see [fix-loop.md](fix-loop.md). Friction it names, and any you hit yourself, becomes a `Friction:` line.
   3. **Integrate,** one ticket at a time. Treat the report as claims: confirm that the `Refs #<t>` commits are there and hold only this ticket's files.
      - From a slot: `git rebase epic/<epic>-<slug>` in the slot. A conflict goes back to the implementer, who knows what the change is for. Once the tests below pass, run `git merge --ff-only epic/<epic>-t<t>` in the epic tree. Git refuses when a ticket building there has changed the same file; integrate after that ticket's commit.
      - In the epic tree the commits are already on the branch.
      - Tests, run fresh: typechecking, the tests the report names and those of the tickets that landed since BASE. Run the full suite instead when the baseline run took under two minutes and nobody else is building in that tree, since a neighbour's half-finished code would turn it red. A failure that only the combination shows goes to the implementer of the later ticket.

      Write the `integrated` line and start the tickets it unblocks at once; they do not wait for the review.
   4. **Review.** Write the ticket's first review package and dispatch the ticket reviewer. Resolve each "⚠️ cannot verify from diff" item yourself; a real gap counts as a spec ❌.
   5. **Fix loop.** On spec ❌, any Critical or Important finding, or a confirmed ⚠️ gap, follow [fix-loop.md](fix-loop.md). When a fix changes an interface a ticket in progress uses, send that ticket's implementer the new one. Minor findings go to the ledger as `minor` lines and stay out of the loop.
   6. **Complete.** Write the `complete` line and give its place to the next ready ticket.

6. **Final review.** Once every ticket is settled, run the full suite fresh. Call the Skill tool with "meyden-devflow:code-review" with the fixed point `origin/<base>` and the epic's issue number as the spec. Merge its findings with the ledger's `minor` and `parked` lines into one fix list, deciding which minors are worth fixing now (a ruling for each you drop), write it to `<W>/final-findings.md`, and dispatch the fix wave with the fix-wave prompt: one subagent per group of findings that touch the same code, each placed in a tree by the same modes as a ticket (a slot's branch is `epic/<epic>-fix<g>`) and integrated the same way. A handful of small findings is one group. Run the full suite again when all have landed, write their commits to `<W>/final-review-1.diff`, run one re-review with the final files, rule on what it leaves open, and write the `Final:` line. This is the run's only fix wave. Then remove the slots: `git worktree remove <path>` and `git branch -d <branch>` for each, except a blocked ticket's branch. Both commands refuse when work would be lost; look at what is there instead of forcing them.
   **Done when** every finding of the final review is fixed or carries a ruling, the full suite is green apart from tests red at baseline, the slots are gone, and the `Final:` line is written.

7. **Pull request.** Push the branch and open a pull request to the base branch through the tracker skill, following its PR template. After its last section add one more, headed in the project's language (`## Rulings` / `## Entscheidungen während der Umsetzung`), listing every `Ruling:` line of the ledger in order with what it costs if wrong, then the parked findings, the blocked tickets and any tests red at baseline. That section is the only place the decisions you took on the user's behalf reach them. Move the epic and every completed ticket to the testing status. Write `Finished: PR #<n>` and send a PushNotification: the PR number, how many tickets landed and how many rulings to read. Bring `learnings.md` up to date (see Learnings). Then ask for the sign-off as [SKILL.md](SKILL.md) describes; merging, closing and the last cleanup hang on that one answer. The epic tree stays until then, since the user iterates on review feedback there.

When the run stops early (one of the four stop reasons, or no unblocked ticket left), write `Stopped: <reason>`, send a PushNotification that leads with what the user has to decide, and ask it.

**Done when** every ticket in the task graph has a `complete` or `blocked` line, the full test suite passes apart from tests red at baseline, every review finding is fixed or carries a ruling, and the pull request is open with every ruling listed.
