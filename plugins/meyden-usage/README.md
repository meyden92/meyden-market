# Usage Band

A mod that draws a band above the prompt and marks every skill that is loaded. The band:

```
◔ 14% 5h · resets 1h7m    ◕ 83% 7d · resets 3h47m    ◑ 26% ctx 183k / 700k · +12k last turn · cache 98% warm 4m
Opus 5.5 · effort high · session 32m · $1.23
```

- **Rate limits**: one segment per window the API reports (`five_hour`, `seven_day`, a gateway's
  `spend_limit`), with percent used and time to reset. The ring turns amber at 50% and red at 90%.
  The windows exist only when signed in with a Claude subscription; with an API key they are
  hidden.
- **Context**: how full the context window is, in percent and tokens. Amber from 60%, red from
  80%. Shows `–` before the first response and after an Esc interrupt. When a compaction window
  smaller than the model's is set (`/config`, settings or `CLAUDE_CODE_AUTO_COMPACT_WINDOW`), the
  band measures against it; it reads that window from the context breakdown after each turn.
  Then how many tokens the last turn added, the share of its input the prompt cache served, and
  whether the cache is still warm, with the time until it expires.
- **Session**: the model, its effort level, how long the session has run and what it has cost.

The desktop Code tab draws SVG rings; the terminal draws `○◔◑◕●` glyphs. Nothing is drawn in
`claude -p`, the VS Code chat panel or the Agent SDK.

## Loaded skills

Each Skill call is drawn as a bordered card instead of the usual quiet row:

```
╭──────────────────────────────────────────────────────────────╮
│ ◆ SKILL meyden-devflow:tdd · loaded by Claude · ~4k tokens   │
╰──────────────────────────────────────────────────────────────╯
```

- When Claude Code folds several calls into one count line, the skills among them are named below it.
- A skill loaded in a subagent, by its own Skill call or preloaded from its `skills` frontmatter,
  adds a line to the main transcript: `◆ Skill tdd · loaded by explorer "find auth" · ~4k tokens`.
  Claude does not read that line.
- `/usage-skills` opens a pane with every load of the session, newest first: time, skill, who loaded
  it or how (Claude, a subagent, typed as a command, preloaded) and its size. Skill calls that failed
  are listed as `not loaded`. `/clear` empties the list.

The token figure is an estimate, four characters per token. A skill you ask for in a prompt ("use the
tdd skill") counts as loaded by Claude, because Claude makes the call. Claude Code does not say which
subagent a preloaded skill belongs to, so the line reads `a subagent` while several are running. Each
session lists only its own skills.

## Settings

`/plugin` → meyden-usage → Configure switches the band's parts on and off: rate limits, context,
last turn and cache (shown after the context figures), and session. All are on by default. With
every part off the band draws nothing of its own. "Mark loaded skills" switches the skill cards and
the transcript lines; `/usage-skills` works either way.

## Context pane

`/usage-context` opens a pane with the context window broken down as `/context` breaks it down:
one row per category with its tokens and share of the window, and where the window comes from.
`r` counts again.

## Demo pane

`/usage-demo` opens a pane whose buttons try out what a mod can do: toasts, transcript notes, the
status line, `$.ui.ask`, a Haiku call (`$.model.complete`, spends your plan), a summary of the
conversation (`$.model.fork`), filling the prompt box, starting a turn, hidden prompt context, a
spinner suffix, tagged tool rows, a guard that asks before every Bash call, `$.state`, a
`$.clock` timer, `$.store`, Input, Select, Svg, Code, Link and a second pane as a tab. The toggles
stay on until switched off or until `/clear`.

## Install

```bash
claude plugin install meyden-usage@meyden
```

Run `/reload-plugins` in a session that was already open. No `userConfig`.

## Tested with

Claude Code 2.1.358. `claude plugin validate` reports:

```
hooks: session.start, command.run{command=usage-context}, command.run{command=usage-skills}, command.run, tool.call{tool=Skill}, skill.prompt, turn.step, turn.complete, command.run{command=usage-demo}, tool.call{tool=Bash}, prompt.submit, ui.render{component=Spinner}, ui.render{component=ToolUse}, ui.render{component=ToolGroup}, ui.render{component=Pane} (default matcher key: plugin), session.measure, ui.render{component=AbovePrompt} (default matcher key: plugin)
calls: $.agent.list (via recordSkill), $.clock.every, $.clock.now, $.command.register, $.model.complete (via haiku), $.model.fork (via forkSummary), $.prompt.fill, $.prompt.submit, $.session.model, $.session.usage, $.state.get, $.state.set, $.store.get (via storeDemo), $.store.set (via storeDemo), $.ui.ask, $.ui.close, $.ui.invalidate, $.ui.log, $.ui.open, $.ui.resolve, $.ui.status (via toggleStatus), $.ui.toast
```

## Stored data

One `$.store` key, `demo-presses`, counts presses of the demo's store button.
