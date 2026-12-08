# Changelog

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
