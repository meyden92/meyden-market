# Changelog

## 1.2.1

- Every Agent call is drawn as a bordered card with the subagent's type, model, effort, tokens and
  duration. A subagent started by another subagent or a workflow adds a transcript line when it ends.
- A transcript line for each CLAUDE.md or rule file that is loaded, with the reason.
- A transcript line when a hook or plugin adds text that only Claude reads, with its size.
- Plugin options `show_agents`, `show_rules` and `show_notes` switch these off. All default to on.

## 1.2.0

- Every Skill call is drawn as a bordered card with the skill's name, who loaded it and its size.
  Skills inside a folded run of calls are named below its count line.
- A skill loaded by or preloaded into a subagent adds a line to the main transcript.
- New `/usage-skills` command: a pane with every skill the session and its subagents loaded, and the
  Skill calls that failed.
- Plugin option `show_skills` switches the cards and transcript lines off. On by default.

## 1.1.0

- Plugin options `show_limits`, `show_context`, `show_turn` and `show_session` switch the band's parts on and off. All default to on.

## 1.0.0

- Renamed from `usage-band` to `meyden-usage`. Skills, agents and commands are now invoked as `meyden-usage:…`; install with `/plugin install meyden-usage@meyden` and replace `usage-band@meyden` in `enabledPlugins`.

## 0.3.3

- `plugin.json` drops `$schema`, which claude.ai strips with an "unrecognized key" warning on every
  sync.

## 0.3.2

- The demo guard's failure message tells Claude to report the error to the user.

## 0.3.1

- The cache figure adds the prompt cache's state from `promptCache` (Claude Code 2.1.333): `warm`
  with the time until it expires, or `cold`.
- The band skips its work while the person has collapsed it (`isCollapsed`), since nothing of it
  is on screen.
- `Text` uses `weight="bold"`; `bold` is deprecated since Claude Code 2.1.299.
- `engines["claude-code"]` requires 2.1.333 or later.

## 0.3.0

- The context segment measures against the compaction window when one smaller than the model's
  is set. It showed `ctx 183k / 1M` for a 700k window, because `usage.context.window` is the
  model's limit; the compaction window is only in the context breakdown (`rawMaxTokens`), which
  the band now reads after each main-loop turn.
- The context segment adds the tokens the last turn added (`+12k last turn`) and the share of its
  input the prompt cache served (`cache 98%`).
- The session segment adds the effort level and the session's cost.
- New `/usage-context` command: a pane with the context window broken down by category.

## 0.2.1

- `/usage-demo` is registered in non-interactive sessions too. The desktop Code tab starts
  sessions non-interactive, so the command was missing there.

## 0.2.0

- The band shows context fill (`42% ctx 84k / 200k`, amber from 60%, red from 80%) and the model
  with the session's age, in place of cost. The cost ledger (session, day and month totals in
  `$.store`) is removed.
- Terminal rings draw as glyphs again: the band used `'Svg' in els`, which is true on the
  terminal too, so the terminal dropped the icons.
- New `/usage-demo` command: a pane whose buttons try out toasts, transcript notes, the status
  line, `$.ui.ask`, `$.model.complete`, `$.model.fork`, filling and submitting the prompt, hidden
  prompt context, a spinner suffix, tagged tool rows, a Bash guard, `$.state`, `$.clock` timers,
  `$.store`, Input, Select, Svg, Code, Link and a second pane.

## 0.1.0

- First release: a band above the prompt with the plan's 5h and 7d rate-limit windows (percent
  used and time to reset) and the cost of this session, today and this month.
