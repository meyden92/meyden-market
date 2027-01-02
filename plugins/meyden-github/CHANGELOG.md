# Changelog

## 2.0.0

- **All GitHub work goes through the GitHub MCP connector instead of `gh`.** Set the connector up once before you update; the README lists the URL and the two headers. `gh`, `jq`, Python and Bash are no longer needed, and the skill works in cloud sessions.
- `meyden-gh` and all its verbs are gone. The rules they enforced are in the skill, which names the connector tool for each job.
- The guard is now a mod. Besides closing keywords (`Closes #N`, now also `Closes owner/repo#N`) it denies merges that do not name the reviewed commit. It watches the connector's pull-request tools and `gh pr` in Bash, PowerShell and Monitor; before, it watched `gh pr` in Bash only. If it fails, the call is denied.

## 1.2.0

- Your order to merge a pull request now counts as sign-off for its issues when the work was verified (test suite, e2e or the agent's own check, before or after the merge). Saying that a ticket or epic is finished counts on its own. Green tests without either still close nothing.
- New workflow "Close out finished work": on a sign-off the agent closes the finished issues without being asked, sets the `done` label, removes the old status label, `ready-for-agent` and blocked labels, closes the epic once it has no open sub-issue, and names every issue it left open with the reason.

## 1.1.2

- `meyden-gh issue status` takes several issue numbers (`issue status 20 21 22 done`) and reads all of them before writing to any, so a wrong number stops the call with nothing changed.
- New verb `meyden-gh issue close <n...> [--reason completed|not_planned] [--comment "..."]`: sets the `done` label, then closes each issue. Without a `done` label in the repository it closes and says so.
- The skill routes writes that hit several issues through one call.

## 1.1.1

- Plugin paths in skills are in double quotes, in `!` lines, commands and `allowed-tools` alike. A plugin synced from claude.ai lives under `~/Library/Application Support/…`, and an unquoted path split at that space.

## 1.1.0

- New verb `meyden-gh branches`: lists local branches whose remote branch is gone, each with its pull request; `--apply` deletes those whose pull request was merged and prints the commit to restore each. The checked-out branch, branches in other worktrees and branches without a merged pull request stay.

## 1.0.0

- Renamed from `github-flow` to `meyden-github`. Skills, agents and commands are now invoked as `meyden-github:…`; install with `/plugin install meyden-github@meyden` and replace `github-flow@meyden` in `enabledPlugins`.
- Project rules move from `.claude/skill-context/github-flow/` to `.claude/skill-context/meyden-github/`; move existing folders by hand.

## 0.2.1

- `plugin.json` drops `$schema`, which claude.ai strips with an "unrecognized key" warning on every
  sync.
- `hooks/hooks.json` drops `suppressOutput`: it is not a hook configuration field (only a field of a
  hook's JSON output, where it has no effect), and claude.ai warned that it was not stored.

## 0.2.0

- `meyden-gh` moved from `bin/` to `scripts/`, because claude.ai refuses plugins with a top-level
  `bin/`. It is no longer on PATH: the skill calls it as `${CLAUDE_PLUGIN_ROOT}/scripts/meyden-gh`.
  Permission rules naming the bare `meyden-gh` no longer match.

## 0.1.4

- `hooks/pr_guard.py` is executable, so `check_plugin.py` passes.

## 0.1.3

- Rules read at normal volume: no "ruins a session", "house rules, not suggestions" or
  "Mandatory" framing; the rules and their reasons are unchanged.
- Rule 12 asks for a re-read only after assignments and bulk body updates; the verbs already read
  back every other write. Rule 8 states the goal of an overview, rule 11 is one paragraph.
- The verbs section says they exist for their traps and that plain `gh` / `gh api` is fine for
  anything else. The skill ends with how to report a verb or hook that fails.
- The PR template's credits moved to the README.

## 0.1.2

- The command reference names the Monitor tool for waiting on CI with `gh pr checks --watch`,
  instead of only saying to avoid `--watch`.

## 0.1.0

- Split out of `tools` 0.7.0, which is gone; its history is in git. The github skill moves here
  as `github-flow:github`. The executable is now `meyden-gh <verb>` instead of
  `meyden github <verb>`, project rules are read from `.claude/skill-context/github-flow/`
  instead of `.claude/skill-context/tools/`, and the check that denies PR text with a closing
  keyword is now this plugin's own `pr_guard.py` hook instead of part of the SSH guard.
