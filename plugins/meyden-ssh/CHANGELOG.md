# Changelog

## 1.1.2

- `plugin.json` no longer sets `icon`, and `logo.png` is gone. Only Anthropic's plugin directory reads the field; the marketplace sync stripped it with a warning.

## 1.1.1

- Plugin paths in skills are in double quotes, in `!` lines, commands and `allowed-tools` alike. A plugin synced from claude.ai lives under `~/Library/Application Support/…`, and an unquoted path split at that space: the skill failed to load because its `!` status line broke.
- The guard reads the program name of a command with quotes, so `"…/Application Support/…/meyden-ssh" run …` counts as a remote command.

## 1.1.0

- The guard asks only about destructive parts that run on the remote host: the remote command of `ssh`, the verbs, and `scp`/`rsync` with a `host:path`. Local parts of the same command, heredoc text, a local `rsync` and `rsync --delete` with `-n`/`--dry-run` no longer trigger a prompt. Before, any `ssh` or `rsync` in a command made every `rm -rf` in it look remote.
- The confirmation names the host and quotes the command part, e.g. ``on app1: `rm -rf /srv/old` (recursive force delete)``, or the `host:path` an `rsync --delete` empties.
- The skill gives a destructive step its own Bash call with a description naming host and change.
- Audit log: `audit.jsonl` in the plugin data folder records guard decisions and the exit code of every remote command (new `PostToolUse` and `PostToolUseFailure` hooks).

## 1.0.1

- `plugin.json` sets `icon` to `./logo.png` for the plugin listing.

## 1.0.0

- Renamed from `remote-ssh` to `meyden-ssh`. Skills, agents and commands are now invoked as `meyden-ssh:…`; install with `/plugin install meyden-ssh@meyden` and replace `remote-ssh@meyden` in `enabledPlugins`.
- Project rules move from `.claude/skill-context/remote-ssh/` to `.claude/skill-context/meyden-ssh/`; move existing folders by hand.

## 0.2.1

- `plugin.json` drops `$schema`, which claude.ai strips with an "unrecognized key" warning on every
  sync.
- `hooks/hooks.json` drops `suppressOutput`: it is not a hook configuration field (only a field of a
  hook's JSON output, where it has no effect), and claude.ai warned that it was not stored.

## 0.2.0

- `meyden-ssh` moved from `bin/` to `scripts/`, because claude.ai refuses plugins with a top-level
  `bin/`. It is no longer on PATH: the skill calls it as `${CLAUDE_PLUGIN_ROOT}/scripts/meyden-ssh`,
  and the guard hook recognises it by that path, quoted or not. Permission rules naming the bare
  `meyden-ssh` no longer match.

## 0.1.2

- `probe` runs when host facts are needed, not once per host before every first command.
- Telling a configured host from an unknown one now goes through `meyden-ssh pin`, in the skill,
  `onboarding.md` and `troubleshooting.md`; the `ssh -G` hostname check misread an alias named
  after its own target.
- Dropped the re-probe after a fix, duplicated quoting advice and intensifier phrasing; `probe`
  prints its sudo line in normal case. The skill ends with how to report a verb or hook that fails.

## 0.1.1

- The guard also checks the Monitor tool's shell commands, which Claude Code 2.1.314 and later
  hand to Bash-matching hooks: the host pin, the host-key rule and the destructive-command prompt
  now hold for a watch. A follow command (`tail -f`, `journalctl -f`) is allowed there, since a
  watch streams by design and ends at its own deadline.
- The skill points to the Monitor tool for watching a remote log.

## 0.1.0

- Split out of `tools` 0.7.0, which is gone; its history is in git. Its github skill moved to
  `github-flow`, its powerpoint skill was dropped. The SSH skill, the session
  pin and the guard hook move here unchanged. The executable is now `meyden-ssh <verb>` instead
  of `meyden ssh <verb>`, and project rules are read from
  `.claude/skill-context/remote-ssh/` instead of `.claude/skill-context/tools/`.
