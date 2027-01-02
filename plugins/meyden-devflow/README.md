# meyden-devflow

Engineering workflow skills for senior engineers: plan through a structured interview, turn the plan into a spec, split the spec into tracer-bullet tickets on GitHub or GitLab, implement each ticket test-first, and review on two independent axes.

Adapted from [Matt Pocock's skills](https://github.com/mattpocock/skills) (MIT). Changes from the original: the interview family is renamed (`grilling` → `interview`, `grill-with-docs` → `spec-planning`), the issue tracker is GitHub or GitLab, chosen per repository (every tracker operation goes through the skill of `meyden-github` or `meyden-gitlab`), triage and the productivity extras are dropped, and every skill loads project-specific rules at invocation time.

## The main flow

```
/meyden-devflow:spec-planning   plan through an interview; glossary + ADRs written as you go
  → to-spec                     starts when you confirm the plan: spec, published as an issue
  → to-tickets                  starts when you confirm the spec: tracer-bullet tickets with blocking edges
/meyden-devflow:implement       a ticket, or a whole epic on its own: independent tickets built at the same time, a review per ticket, rulings instead of questions, a pull request at the end
/meyden-devflow:code-review     two-axis review: repo standards + spec fidelity
```

You decide at three points: the plan (`spec-planning`), the spec (`to-spec`) and the pull request. `to-tickets` settles the breakdown on its own and reports it. You start `implement` after a `/clear`; it runs without asking, records every decision it takes on your behalf as a ruling, lists them all in the pull request, and sends a notification when it finishes or has to stop. It then asks once whether to merge; your yes also closes the issues and removes the branch and the worktree.

Bug fix or single small change? Skip the spec and the epic: `spec-planning` goes straight to `to-tickets`, or run `/meyden-devflow:to-tickets` yourself. It publishes one detailed ticket linked to the issue that prompted it, then `/meyden-devflow:implement`.

## All skills

| Skill | What it does |
| :-- | :-- |
| `setup` | Run once per repo: records the tracker (GitHub or GitLab), its conventions and domain-doc layout under `docs/agents/` |
| `spec-planning` | Planning interview that maintains `CONTEXT.md` and `docs/adr/` as decisions resolve |
| `interview` | The interview primitive: one question at a time from the frontier, facts looked up, technical calls listed instead of asked, product decisions asked; answer by digit (see [Mod](#mod)) |
| `domain-modeling` | Glossary (`CONTEXT.md`) and ADR discipline; files created lazily in the working repo |
| `codebase-design` | Shared vocabulary for deep modules: interface, depth, seam, adapter, leverage, locality |
| `to-spec` | Conversation → spec issue (labelled `ready-for-agent`) with Global Constraints and a Review Focus, or a revision of the existing spec in place; asks for confirmation before publishing, then starts `to-tickets` |
| `to-tickets` | Spec → vertical-slice tickets, cut so that many can be built at the same time, with Interfaces and Verification, as children of an epic with blocking edges; decides the breakdown without asking; reconciles with existing tickets (keep, revise, new, obsolete) on a re-plan and leaves closing to you |
| `implement` | Build one ticket, or run a whole epic on its own: up to four tickets at a time, each with an implementer, a reviewer and a capped fix loop, `Refs #<n>` commits on `epic/<n>-<slug>` (in a worktree if you want), progress in a ledger inside `.git`, then a whole-branch review and a pull request listing every ruling. It ends with one question; your yes merges, closes the finished tickets and the epic, and removes the branch and the worktree |
| `tdd` | Rules of the red → green loop; tests only at pre-agreed seams |
| `code-review` | Standards axis (Fowler smell baseline, repo overrides) + Spec axis, in parallel sub-agents |
| `wayfinder` | Multi-session planning: a map issue with decision tickets, worked one per session |
| `prototype` | Throwaway logic/UI prototypes that answer one design question |
| `research` | Background agent reads primary sources, writes a cited markdown file |
| `improve-codebase-architecture` | Periodic scan for deepening opportunities, presented as an HTML report |
| `wizard` | Generates an interactive bash script walking a human through manual setup steps |
| `handoff` | Compacts the session into a document a fresh agent can continue from |
| `session-start` | Opens a session: restores the clock, pulls, surfaces open issues, proposes a first task |
| `session-end` | Closes a session: lands the work, verifies the push actually landed, stops the clock |
| `retro` | Retrospective on a session: proposes environment improvements, preferring a deterministic check over a written rule |

`session-start` and `session-end` are deliberately thin. Their baseline is a
sensible minimum; the point is that each project, and each developer, bolts its
own opening and closing steps on through the project rules below.

## Agents

Role agents with a fixed model and effort. Claude picks them by their description; the skills below start them directly, and the agent guidelines `setup` writes map each role to its agent.

| Agent | Model / effort | Started by |
| :-- | :-- | :-- |
| `architect` | opus / high, read-only | `codebase-design` (design it twice) |
| `code-reviewer` | opus / high, read-only | `code-review` (both axes) |
| `debugger` | opus / xhigh | — |
| `qa-engineer` | sonnet / medium | — |
| `researcher` | sonnet / medium | `research`, `interview`, and `wayfinder` through `research` |
| `explorer` | haiku / high, read-only | `improve-codebase-architecture`, `interview` |
| `docs-writer` | haiku / low | — |
| `lsp-prober` | session model | `setup` |

`implement` keeps its own model table for implementers and reviewers.

## Per-repo setup

Run `/meyden-devflow:setup` once per repo and again on a new machine. It asks whether the repository is tracked on GitHub or GitLab, checks the session runs on Opus 5 or Fable 5, then probes the machine (runtime, Claude Code CLI, git access to the remote, language servers) and offers the fixes in one prompt. It writes `docs/agents/issue-tracker.md` (it names the tracker and the skill all tracker operations go through) and `docs/agents/domain.md`, audits the repo's status and `ready-for-agent` labels, writes default agent guidelines into a new `CLAUDE.md` (or offers the missing sections of an existing one), adds an `## Agent skills` block to `CLAUDE.md`/`AGENTS.md`, and merges `autoMemoryEnabled: false` and blank `attribution` into `.claude/settings.json`. It closes with a status table, a readout of how you have been working, and the workflow handover.

`CONTEXT.md` (domain glossary) and `docs/adr/` (architecture decision records) are created lazily in the working repo: git-tracked, never scaffolded up front.

## Project rules

Every skill loads project-specific rules on each invocation, from four files in this order, each one able to override the ones before it:

```
<project>/.claude/skill-context/meyden-devflow/CONTEXT.md              committed · all skills
<project>/.claude/skill-context/meyden-devflow/<skill>/CONTEXT.md      committed · one skill
<project>/.claude/skill-context/meyden-devflow/CONTEXT.local.md        personal  · all skills
<project>/.claude/skill-context/meyden-devflow/<skill>/CONTEXT.local.md personal · one skill
```

Committed files come first, personal `*.local.md` files last: a rule you keep to yourself outranks one the repo shares. `/meyden-devflow:setup` adds `.claude/skill-context/**/*.local.md` to the repo's `.gitignore` so the personal tier stays personal.

Project rules may add to or override the defaults a skill sets; they never authorise skipping a confirmation or publishing without user approval. Each file is size-capped at 8 KB. Keep them short.

`implement` reads two settings from its rules: `parallel: <n>` sets how many tickets are in progress at once (default 4), and `worktree: always` or `worktree: never` answers its question at the start of an epic. Tickets that would get in each other's way in one folder get a temporary worktree each; `never` rules that out, so they run one after the other.

What epic runs find out about the environment goes into `.git/meyden-devflow/learnings.md`, on your machine only and never loaded into a session. A fact found in three epics, or assumed wrongly in two, is proposed for `CLAUDE.md` in the run's closing question.

## Mod

The plugin carries a hooks module (`hooks/register.tsx`) that runs inside Claude Code 2.1.287 or later.

The band draws in the terminal and the desktop Code tab.

**Interview answers**

- When the main conversation's last reply ends with an `interview` question (`❓ **<title>** · <n> open`, numbered choices, `➡️ <number> – <why>`), the band shows the title, how many decisions are still open, and one button per choice, the recommended one marked with ★.
- A digit typed into the empty prompt sends `<n> – <choice>` as your answer. A digit followed by text, such as `2 but with a 5 min TTL`, sends the choice with your remark on the next line. Any other reply is sent as typed.
- The band hides while Claude works and once the question is answered. A question without numbered choices gets no band.

**Issue and ADR autocomplete**

- `#` in the prompt lists the open issues by number and title, the current epic's tickets first when the branch is `epic/<n>-…`; `#ord` filters by title, `#4` by number. The list is loaded through the connector of the tracker `docs/agents/issue-tracker.md` names (GitHub without that file) at session start and refreshed when it is older than five minutes.
- `adr/` lists the files in `docs/adr/` and writes the pick as an @-mention.
- Every `#<n>` in a prompt you send reaches Claude once per session as hidden context: the issue's title, state, labels, the issues blocking it and its body (8000 characters at most, five issues per prompt). On GitLab the body names the blockers, and the `#` list shows no labels.

**Check loop**

- `.claude/skill-context/meyden-devflow/checks.json` lists the project's checks; `/meyden-devflow:setup` proposes it. Each `run` is an argument vector run without a shell, and a `{files}` argument expands to the changed files (a check holding it is skipped when none changed):

  ```json
  { "checks": [{ "name": "typecheck", "run": ["npx", "tsc", "--noEmit"] }, { "name": "tests", "run": ["npx", "vitest", "related", "--run", "{files}"] }] }
  ```

- After a main-conversation turn that edited files, the checks run in the background and a dim transcript line sums them up. When one is red, the band offers **1 Fix round** (sends the red output with the rule to fix the code with the smallest change, not the test), **2 Edit fix prompt** (puts it in the input box), **3 Show output** (Checks pane) and **4 Ignore**.

**Epic progress**

- While `/meyden-devflow:implement` runs an epic, the line under the prompt shows its progress, read from the run's ledger (`.git/meyden-devflow/epic-<n>/ledger.md`) after each command that writes it: `Epic #40 · 3/7 tickets · #44 fix round 2/5, #45 building · 2 rulings`. It shows on the epic branch only, and ends with the pull request number or the reason the run stopped.

Tested with Claude Code 2.1.332. The module registers these hooks and makes these calls:

```
hooks: session.start, classic.SessionStart{source=clear|resume}, tool.call{tool=Edit|Write|NotebookEdit}, tool.call{tool=Bash|Edit|Write}, turn.start, turn.complete, prompt.submit, prompt.autocomplete{token=/"^#[^#\\s]*$"/}, prompt.autocomplete{token=/"^@?(?:docs\\/)?adr\\/"/i}, ui.render{component=AbovePrompt}, ui.render{component=Pane, requestId=checks}
calls: $.clock.now, $.fs.exists (via adrFiles, connect, readChecks, showLedger), $.fs.list (via adrFiles), $.fs.read (via connect, readChecks, showLedger), $.mcp.call (via callTracker), $.process.run (via connect, currentBranch, runChecks, showLedger), $.prompt.fill (via pressFix), $.prompt.submit (via answerQuestion, pressFix), $.state.get, $.state.set, $.tool.list (via connect), $.ui.close (via closeChecksPane), $.ui.log, $.ui.open (via pressFix), $.ui.resolve, $.ui.status (via checkEdits, showLedger)
```

No `userConfig`.

## Requirements

- The connector of your tracker on claude.ai, set up as the README of [meyden-github](../meyden-github/README.md#the-connector) or [meyden-gitlab](../meyden-gitlab/README.md#the-connector) describes
- The plugin for your tracker (same marketplace), `meyden-github` or `meyden-gitlab`: its skill enforces the organisation's issue lifecycle and carries all tracker operations. Install it beside this one; `setup` stops when it is missing.
