---
name: setup
description: Onboarding and per-repo setup for the meyden-devflow skills. It checks the session is running on a model strong enough, probes the machine (skill runtime, the Claude Code CLI, git access to the remote, and whether the repo's language server actually answers), offers the safe fixes, records whether the repo is tracked on GitHub or GitLab, scaffolds its label vocabulary and domain doc layout, then reads back how the developer has been working and hands over the workflow. Run once per repo, and again on a new machine or when something that worked has stopped.
disable-model-invocation: true
background: false
---

# Setup meyden-devflow skills

## Project rules

!`bash "${CLAUDE_PLUGIN_ROOT}/scripts/lib/context.sh" setup "${CLAUDE_PROJECT_DIR}"`

> [!WARNING]
> **The machine probe is written and tested for macOS.** The checks are portable; the fixes are
> not, since they assume Homebrew and macOS paths. On any other platform the probe prints a
> `PLATFORM WARNING` banner and downgrades every macOS fix to MANUAL so nothing doomed gets run
> for the developer.
>
> When that banner appears, **lead the report with it**, before the findings, in your own
> words, stating the detected platform and that each fix needs translating. A developer on
> Linux who reads only the table will otherwise paste `brew install` commands that fail.

Four jobs, in one pass:

- **Steps 1 to 4: the machine.** Can this developer run the meyden-devflow skills at all? Read-only
  probe, then the fixes they approve.
- **Steps 5 to 8: the repository.** The per-repo configuration the other skills assume: an
  issue tracker on GitHub or GitLab, a label vocabulary, a domain doc layout, the agent guidelines in `CLAUDE.md`,
  and the project's Claude settings.
- **Step 9: the report.** One table covering both.
- **Step 10: the developer.** How they have actually been working, and how to use what they
  just installed.

The value here is an honest verdict, so a check that could not be completed is reported as
unknown rather than folded into a pass. Someone will trust the closing table on their first day.

## 1. Settle the tracker, then probe the machine

**GitHub or GitLab?** One repository uses one of them, for its code, issues and CI. Form a
proposal from `docs/agents/issue-tracker.md`, whose title names the tracker of an earlier run,
otherwise from the host in `git remote get-url origin`: `github.com` is GitHub, a host with
`gitlab` in its name is GitLab. For any other host or an alias, GitLab is the proposal when the GitLab
connector's `get_user` (`me: true`) returns a `web_url` on that host. Ask once with
`AskUserQuestion`, the proposal first and marked as recommended, naming the host you read.

| Choice | Tracker skill | Connector tools to look for | Tracker doc template |
| :-- | :-- | :-- | :-- |
| GitHub | `meyden-github:github` | `issue_read`, `issue_dependency_read`, `sub_issue_write` | [issue-tracker-github.md](./issue-tracker-github.md) |
| GitLab | `meyden-gitlab:gitlab` | `get_work_item`, `save_work_item`, `accept_merge_request` | [issue-tracker-gitlab.md](./issue-tracker-gitlab.md) |

Then run the probe:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/preflight.py" --repo "${CLAUDE_PROJECT_DIR}"
```

Read-only: it inspects the runtime and the CLI, whether git reaches the
repository's remote without a prompt, this project's
`.claude/settings.json`, and the file extensions present in the repo. It changes nothing. It does
not look at installed plugins or marketplaces: those come from the developer's claude.ai account
and leave no reliable trace on the machine.

**Before any other check it looks at the model this session is running on**, read from the
session's own transcript. These skills hand you a repo you have just met and expect you to hold a
multi-step plan while reading unfamiliar code; below Opus 5 or Fable 5 the failure is not a refusal but a plausible-looking one: steps quietly skipped, sub-agents
briefed too thinly, a spec that reads well and does not match the codebase.

If the output is a `SESSION` block ending in `BLOCKED`, the script has exited with status 2 and
run no other check. **Stop the skill there.** Relay the model and the three
numbered actions as they are printed, tell the user plainly why the bar exists, and do nothing
else: no probing, no exploring, no writing. A restart on the right model costs a minute; a
setup done badly costs the rest of the week. Do not offer to continue anyway, and do not treat
a user saying "just carry on" as a reason to skip the restart. Offer instead to have the
commands ready for them to paste.

Otherwise the run continues and four blocks come back:

- **status lines**: one per check, `OK` / `WARN` / `FAIL` / `SKIP`
- **FIXES**: numbered, each tagged `AUTO` (a command that can be run for the developer) or
  `MANUAL` (something only they can do)
- **PROJECT-SETTINGS**: the settings this project's `.claude/settings.json` is missing, for step 8
- **LSP-PROBES**: one sample file per detected language, for step 3

If the command itself fails with `python3: command not found`, that is the finding, and the
most important one: the probe is Python, and so is nearly every script bundled with the meyden
skills. Report it as a failed preflight with `brew install python` (or `xcode-select --install`)
as the first action, and go no further: everything downstream depends on it.

Hold the findings until the closing table: a running commentary of failures reads as alarming,
and some of them are about to be fixed.

**Done when** the tracker is chosen and you have the output through the `SUMMARY` line, or the run was `BLOCKED` and you
have stopped.

## 2. Launch the working-habits analysis

Start this now so it runs while the rest of the setup happens, and read it back in step 10.

Run both commands as background Bash commands, in one message, each redirecting its output to a file in the temp directory; read the files back in step 10:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/session_stats.py" --models  --repo "${CLAUDE_PROJECT_DIR}" --days 30
python3 "${CLAUDE_SKILL_DIR}/scripts/session_stats.py" --hygiene --repo "${CLAUDE_PROJECT_DIR}" --days 30
```

If a run errors or the project has no recorded history, that is the finding: record working
habits as unknown in step 10 rather than inventing a pattern.

**Done when** both commands are running. Do not wait for them. Carry on with step 3.

## 3. Prove the language servers answer

The script confirms that the server binary is on PATH. That does not show that the server
*answers*: the official LSP plugins ship no binary, they only declare a
command to launch, and a server can start and still fail to resolve the project or index it.

For each entry under LSP-PROBES, spawn `meyden-devflow:lsp-prober` once, passing every target
as a plugin name paired with its sample file path.

**Run it in the foreground**: pass `run_in_background: false`. Background subagents get a
narrower tool set that excludes `LSP`, so a backgrounded prober reports the tool as missing
instead of probing anything.

When LSP-PROBES is absent, no supported language was detected: record language servers as not
applicable and move on.

**Done when** every LSP-PROBES entry carries a WORKING, BROKEN, or UNKNOWN verdict.

## 4. Offer the machine fixes

**AUTO fixes**: collect them into one `AskUserQuestion` with `multiSelect: true`, one option
per fix, labelled with what it changes (`install the language server`). Two
things belong in each description: the command itself, and what it touches. Installing a package
and changing a setting deserve different levels of thought.

Ask once. Then run the approved commands in the order the script listed them. Report a fix that
fails with its error and carry on to the rest.

**MANUAL fixes**: these go in the closing table, at two lines at most: the action, and where
to do it. A new developer reading "run `git ls-remote origin` in your terminal and sign in" can
act immediately; a paragraph about sign-in methods sends them searching.

Re-run the step 1 probe once after applying any fix, and build the table from that second run,
so it reflects the machine as it now stands. Re-probing the language servers is worth it only
if a fix installed a server.

**Done when** every AUTO fix has been applied, declined, or has failed with its error recorded.

## 5. Explore the repository

The rest is prompt-driven, not a script. Explore, present what you found, confirm with the
user, then write.

Look at the current repo to understand its starting state. Read whatever exists; don't assume:

- `git remote -v` and `.git/config`: which repository on the chosen tracker is this?
- `AGENTS.md` and `CLAUDE.md` at the repo root: does either exist? Is there already an `## Agent skills` section in either? Which sections of [agent-guidelines.md](./agent-guidelines.md) does it already cover, matched by meaning rather than heading?
- How the app runs locally: dev server command, database, whether it is a web app checked in a browser. This fills the guidelines' `## Toolchain` section.
- `CONTEXT.md` and `CONTEXT-MAP.md` at the repo root
- `docs/adr/` and any `src/*/docs/adr/` directories
- `docs/agents/`: does this skill's prior output already exist?
- The project's check commands: typecheck, lint and test scripts in `package.json`, a `Makefile`, `pyproject.toml`, `Cargo.toml` or `go.mod`, and whether the test runner can run only the tests related to a set of files (`vitest related`, `jest --findRelatedTests`). Also `.claude/skill-context/meyden-devflow/checks.json`, if it already exists.
- [Bounded contexts](https://martinfowler.com/bliki/BoundedContext.html), in the DDD sense. Almost every repo has just one.

If no remote points at the chosen tracker, stop and tell the user: these skills track work in the
issues of the repo's own remote, so it needs one (or the user's explicit go-ahead to configure
the tracker doc anyway, e.g. for a repo about to be pushed).

Check that the tracker skill from step 1 is among the skills available in this session. If it is
missing, say so and stop: every tracker operation goes through it, and there is no fallback.
The developer adds the plugin in their claude.ai account: `meyden-github` or `meyden-gitlab`.

Then check the connector that skill works through: look for the tools step 1 lists and read the
repository's labels (`list_label` on GitHub, `search_labels` on GitLab). The closing table gets one row for it, and a missing tool or a refused
call is a MANUAL fix: the developer sets up the connector as that plugin's README
describes.

## 6. Present findings and confirm

Summarise what's present and what's missing. There is only one genuine question:

**Section A: Issue tracker.** Settled in step 1. Record it in `docs/agents/issue-tracker.md` from
the template for that choice. Keep the title line as the template has it: the plugin's mod reads
the tracker from it. When the file exists for the other tracker, say that it will be replaced.

**Section B: Domain docs.** Default to **single-context**: one `CONTEXT.md` + `docs/adr/` at
the repo root. This fits almost every repo; write it without asking.

Offer **multi-context** (a root `CONTEXT-MAP.md` pointing to per-context `CONTEXT.md` files)
only when exploration found several bounded contexts. Then confirm which layout they want.

**Section C: Checks.** The meyden-devflow mod runs the project's checks itself after Claude edits
files and after every ticket of an epic run. Propose `.claude/skill-context/meyden-devflow/checks.json`
from the commands exploration found, fast ones first. Each check is an argument vector run without
a shell; a `{files}` argument expands to the changed files, and a check holding it is skipped when
no file changed:

```json
{
  "checks": [
    { "name": "typecheck", "run": ["npx", "tsc", "--noEmit"] },
    { "name": "tests", "run": ["npx", "vitest", "related", "--run", "{files}"] }
  ]
}
```

Leave the file out when the repo has no check commands.

**Section D: Agent guidelines.** [agent-guidelines.md](./agent-guidelines.md) is the default
`CLAUDE.md` body. Fill its placeholders for this repo:

- `<language>` and the four closing headings (`<blocked-on-you>`, `<changed>`, `<found>`,
  `<how-to-test>`) and `<proposal>`: in the language the user writes in, e.g. German with real
  umlauts and `ß`, and **Blockiert auf dich**, **Geändert**, **Gefunden**, **So testest du es**,
  `Vorschlag`.
- `<doing-label>` and `<testing-label>`: the doing and testing status labels step 7 settles;
  the draft shows them as placeholders, and step 8 writes the final names.
- `<e2e-clause>`: ` and the e2e suite (plus a new spec where the change earns one)` when the repo
  has an e2e suite, otherwise empty.
- `<toolchain>`: how to run the app and check a change, from exploration (local database, dev
  server, the in-app browser for a web app). Drop the section when there is nothing to say.
- Drop the TypeScript sub-list under `## Coding` when the repo has no TypeScript.

When neither `CLAUDE.md` nor `AGENTS.md` exists, the filled template is the new file. When one
exists, offer the template sections it does not cover yet in one `AskUserQuestion` with
`multiSelect: true`, one option per section. Never rewrite a section the file already has.

Show the user a draft of:

- `checks.json`, when Section C proposed one
- The filled agent guidelines, or the sections the user chose to add
- The `## Agent skills` block to add to whichever of `CLAUDE.md` / `AGENTS.md` is being edited (see step 8 for selection rules)
- The contents of `docs/agents/issue-tracker.md` and `docs/agents/domain.md`

Let them edit before writing.

## 7. Audit the labels

The meyden-devflow skills assume a label vocabulary on the repository. Read what exists
(on GitHub `list_label` with `perPage: 100`, every page; on GitLab `search_labels`) and check
it against what the skills need:

- **Status stages**: one label per lifecycle stage *todo → doing → testing → done*. Any existing vocabulary counts (`In Arbeit`, `Status: Doing`, and `workflow::Doing` are all the same stage: match by meaning, not exact name); a stage no label covers is missing.
- **`ready-for-agent`**: marks an issue fully specified and agent-grabbable; applied by `/meyden-devflow:to-spec` and `/meyden-devflow:to-tickets`.
- **`wayfinder:map`, `wayfinder:research`, `wayfinder:prototype`, `wayfinder:interview`, `wayfinder:task`**: needed only if the team will use `/meyden-devflow:wayfinder`; offer them as an optional group rather than creating them by default.

If the connector check in step 5 failed, this step cannot run. Record the labels as
unknown in the closing table with the connector setup as the next action, and move on.
Don't guess at what the repository has.

Present the missing labels and **offer to create them**: setup is the one sanctioned moment to
create labels, and only with the user's confirmation, because a new label reshapes everyone's
board. For missing status stages propose names in the project's language: e.g. `Erstellt` /
`In Arbeit` / `Testing` / `Abgeschlossen` on a German project, `Todo` / `Doing` / `Testing` /
`Done` on an English one, each with a short description and a colour that reads as its stage
(`428BCA` todo, `E67E22` doing, `F0AD4E` testing, `5CB85C` done). On GitHub, create them with
`label_write`; the colour is bare hex without `#`. The GitLab connector cannot create labels: give
the user the list with names and colours and the link `<project url>/-/labels`, and read the
labels again once they say it is done.

Never rename or replace labels the repository already has: an existing vocabulary wins over the
proposed one, even when the names differ.

## 8. Write

**Pick the file to edit:**

- If `CLAUDE.md` exists, edit it: append the guideline sections chosen in Section D before
  `## Agent skills`.
- Else if `AGENTS.md` exists, edit it the same way.
- If neither exists, ask the user which one to create (don't pick for them), and write the filled
  agent guidelines from Section D into it.

Never create `AGENTS.md` when `CLAUDE.md` already exists (or vice versa). Always edit the one that's already there.

If an `## Agent skills` block already exists in the chosen file, update its contents in-place rather than appending a duplicate. Don't overwrite user edits to the surrounding sections.

The block:

```markdown
## Agent skills

### Issue tracker

Issues live in this repo's [GitHub | GitLab] issues. See `docs/agents/issue-tracker.md`.

### Domain docs

[one-line summary of layout: "single-context" or "multi-context"]. See `docs/agents/domain.md`.
```

Then write the docs files using the seed templates in this skill folder as a starting point:

- the issue tracker template from step 1
- [domain.md](./domain.md): domain doc consumer rules + layout

Write `.claude/skill-context/meyden-devflow/checks.json` as confirmed in Section C. An existing file
is updated in place, keeping checks the user added.

**Keep personal skill rules out of git.** Every skill in this plugin loads project
rules from `.claude/skill-context/meyden-devflow/`, where `CONTEXT.md` is shared
with the team and `CONTEXT.local.md` is one developer's own. The personal tier only
works if it stays uncommitted, so ensure the repo's `.gitignore` carries:

```gitignore
.claude/skill-context/**/*.local.md
```

Already present → leave it. Missing → append it under a one-line comment. If the
repo has no `.gitignore`, create one containing just this rule.

**Merge the project's Claude settings.** When step 1 printed a `PROJECT-SETTINGS` block, write
those keys into `<repo>/.claude/settings.json`:

```json
{
  "autoMemoryEnabled": false,
  "attribution": { "commit": "", "pr": "" }
}
```

`autoMemoryEnabled: false` keeps per-session memory files out of a repo the whole team shares;
the blank `attribution` strings keep tool branding out of commit messages and pull requests,
which is what the conventions in `docs/agents/issue-tracker.md` assume.

**Merge, never overwrite.** Read the file first if it exists, add only the keys the block listed,
and leave everything else (`permissions`, `hooks`, `enabledPlugins`) exactly as it is. Under
`attribution`, set only `commit` and `pr`; any other key the project put there stays. If the file
does not exist, create it with just these keys. This file is committed, so say in the report that
it changed.

## 9. Report

Close with one markdown table covering **every** check from the probe *and* every piece of repo
configuration, including the ones that passed, since "what is already working" is half of what
the developer asked for.

| Area | Check | Status | Detail |
| :-- | :-- | :-- | :-- |
| Claude Code | claude CLI | ✅ working | 2.1.352 at `~/.local/bin/claude` |
| Git | remote access | ❌ not working | Run `git ls-remote origin` in your terminal and sign in |
| GitHub | connector | ✅ working | read 14 labels from `acme/shop` |
| Language server | typescript-lsp | ✅ working | 47 symbols returned from `src/index.ts` |
| Repo config | issue tracker | ✅ working | wrote `docs/agents/issue-tracker.md` |
| Repo config | labels | ⚠️ check | created 4 status stages; `ready-for-agent` declined |
| Repo config | checks | ✅ working | wrote `checks.json` with typecheck, tests |

Use ✅ working, ⚠️ check, ❌ not working, and `-` not applicable. Order rows by area in the
sequence the probe reported them, with `Repo config` last. For anything not working, the Detail
cell holds the next action: the command for an AUTO fix the developer declined, or the short
instruction for a MANUAL one.

Under the table, add two lines: whether this machine is ready to work on the repository, and
which meyden-devflow skills now read from the files that were written. Say `❌` plainly where it
applies; a setup that reads as reassuring when git cannot reach the remote has failed at its only job.

Mention they can edit `docs/agents/*.md` directly later: re-running this skill is only
necessary to restart from scratch or to re-check the machine.

**Done when** the table has a row for every check the probe reported and every file this skill
wrote, every not-working row names a next action, and the verdict line is present.

## 10. Working habits, and how to use these skills

Read the two output files from step 2.

### How they have been working

Two questions, answered from the data and nothing else. Where the numbers do not support a
claim, say so rather than reaching for the generic advice.

**Model.** `--models` gives turns by model, turns by effort, and a per-session verdict. The
bar is Opus 5 or Fable 5; effort is reported for information only. Judge on the share of
*turns*, not the share of sessions: a one-turn session on Haiku is noise, a 400-turn session on
Sonnet is the whole picture. If most work already clears the bar, say so in one line and name the
exceptions. If it does not, be specific about the cost: on a weaker model these skills skip steps
in long procedures and brief sub-agents too thinly, so a spec or a ticket set comes back
plausible and wrong, and the time lost is in the review that catches it, or in the week that
does not.

**Context hygiene.** `--hygiene` gives sessions, prompts per session, hours, `/clear` count,
long-running sessions, and which sessions mixed planning commands with building ones. What to
look for, and what each one means:

- **Long-running sessions**: one context carrying a whole day. Late work in that session is
  reasoning over a transcript that is mostly irrelevant to it.
- **Rare `/clear`** relative to the number of distinct tasks: the same context reused for
  unrelated work.
- **Planning and building in one session**: `spec-planning` or `to-tickets` in the same session
  as `implement`. The spec conversation is exactly the context an implementer does not need, and
  it crowds out the code they do.
- **Bookends unused**: `session-start` / `session-end` / `handoff` never invoked.

Turn what you find into concrete advice tied to their own numbers ("your longest session ran 7.2
hours across planning and two tickets: that is three sessions"). If the data shows they already
work this way, say that and move on; manufacturing a problem to have advice to give wastes the
only credibility this report has.

### How to use what they just installed

Close by handing over the workflow. Keep it short (this is a map, not a manual) and cover only
plugins available in this session.

**The flow, one session per box:**

```
/meyden-devflow:spec-planning   →  /to-spec  →  /to-tickets
                                                  ↓
                               /implement <ticket or epic>
```

Say plainly that the boxes are sessions: `spec-planning`, `to-spec` and `to-tickets` share one,
because each builds on that conversation, and `/clear` before `implement` is the point.
`to-tickets` exists so each ticket is small enough to fit one fresh context. Given an epic,
`implement` runs the epic on its own: an implementer and a reviewer per ticket, decisions recorded as rulings instead of questions, and a pull request that lists them. The user types `spec-planning` and `implement`; `to-spec` and `to-tickets` start by themselves once the plan and the spec are confirmed. The user's turns are the plan, the spec and the pull request.

Then, briefly:

- **Small change?** Skip spec and tickets: `/interview`, then `/implement`.
- **Too big to plan in one go?** `/wayfinder` first.
- **Bookends**: `/session-start` to open, `/session-end` to land the work, `/handoff` when
  context runs out before the work does.
- **Session went badly?** `/retro` turns it into concrete fixes to the agent's environment.

**What happens without them asking**: the part developers most often miss:

- The tracker skill fires on its own for anything on GitHub or GitLab (issues, pull or merge requests,
  CI runs, labels); they never need to name it, in German or English.
- `domain-modeling` fires when a hard-to-reverse decision crystallises in ordinary work and
  writes the ADR.
- Every skill reads this repo's rules from `.claude/skill-context/meyden-devflow/` on each
  invocation: that is where to put a convention instead of repeating it every session.

End with the single next command for this repo: usually `/meyden-devflow:session-start`, or
`/meyden-devflow:spec-planning` if they came here with a feature in mind.

**Done when** both outputs have been read, each of the two questions has a verdict grounded in
their numbers or an explicit "not enough data", and the handover names the next command.
