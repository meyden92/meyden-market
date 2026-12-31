# meyden-three

Makes Claude Code build, debug and optimize three.js scenes on its own. In a three.js project you state the goal; Claude loads the skills it needs, hands parts to specialist agents, and checks the result in a browser.

## Install

```bash
/plugin install meyden-three@meyden
```

Needs Claude Code 2.1.323 or later and `python3` on the PATH (hooks and executables, standard library only).

## How it works

1. **Session start.** A hook reads `package.json` and HTML import maps. In a three.js project it tells Claude the installed three release, React Three Fiber and related packages, the renderer in use, and to load the `build` skill for 3D work. In other projects it prints nothing.
2. **`build` skill.** Picks the renderer for new projects, loads the topic skills the task needs, dispatches agents for separable parts, and requires a visual check before reporting done.
3. **After every edit.** A hook scans what Claude just wrote, through Write, Edit or a Bash command, for outdated three.js API (41 rules, gated by the installed release) and returns the replacement.
4. **Visual check.** The `visual-qa` skill runs the page, captures frames with the browser tools the session has, reads the console and frame stats, and judges the frames. The `visual-critic` agent gives an independent verdict on looks.

## Skills

For three.js r188, WebGL and WebGPU. Each skill is a short `SKILL.md` with the rules every task needs; the details are in its `references/`, read when the task calls for them.

| Skill | Covers |
| :-- | :-- |
| `build` | Entry point: stack, renderer choice, skill and agent routing, verification |
| `scene` | Camera, renderer, loop, geometry, instancing, lights, shadows, picking, controls, labels |
| `assets` | Loading, textures, gltf-transform, CC0 and AI sources, Blender, texture streaming, export |
| `materials` | Built-in materials, GLSL and TSL shaders, post-processing, TAAU, realistic surfaces |
| `motion` | Clips, skeletons, character control, Rapier physics |
| `world-generation` | Seeded worlds, open-world streaming, plants, real map data, sky and water |
| `performance` | Finding the bottleneck, frame cost, stutter, measuring |
| `visual-qa` | Run, capture, judge; rendering faults, WebGPU-only failures, art direction |
| `react-three-fiber` | Canvas, hooks, drei, WebGPU inside React |
| `xr` | WebXR sessions, controllers, AR hit test, `@react-three/xr` |
| `audio` | Positional audio, unlocking, pooling, audio-reactive visuals |
| `upgrade` | `/meyden-three:upgrade` refreshes skills and lint rules for a new three.js release (user-invoked) |

Measured numbers in the references come from one game on one laptop and say so; findings from other projects are marked as reported.

## Agents

| Agent | Role |
| :-- | :-- |
| `scene-builder` | Scene structure, cameras, lights, geometry, controls |
| `shader-artist` | TSL and GLSL materials, post-processing |
| `asset-engineer` | Model and texture optimization, loaders, animation clips |
| `performance-auditor` | Measures and ranks fixes; edits nothing |
| `visual-critic` | Scores screenshots against the brief; reads only the frames |

## Executables

In `scripts/`, not on PATH (claude.ai refuses plugins with a top-level `bin/`). The skills, the agent
and the hook call them as `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`.

| Command | Does |
| :-- | :-- |
| `three-check [path ...]` | Lists outdated three.js API in source files; exit 1 on findings |
| `three-stats start` | Starts the frame-stats collector on `127.0.0.1:47186` and prints the probe snippet |
| `three-stats latest` | Newest sample as JSON: fps, frame time, draw calls, triangles, geometries, textures |
| `three-stats snippet` / `stop` / `serve` | Probe lines; stop the collector; run it in the foreground |

The probe at `http://127.0.0.1:47186/probe.js` also exports `compare` (two variants in turns, median, p95, longest frame, GPU time), `countTextures` (materials past WebGPU's 16 textures) and `probeMaterial` (one material alone in WebGPU, pixels read back).

The collector exits after 30 minutes without a sample. `THREE_STATS_PORT` changes the port for the executable; the pane reads the default port.

## Frame-stats pane

`/three-stats` starts the collector and opens a pane with the live numbers of the page that has the probe attached. Values past the budget are drawn in the warning color. The budget comes from the page, `probe.attach(renderer, { budget: { frameMs: 33, calls: 2000, triangles: 5e6 } })`; without one it is 16.7 ms, 200 draw calls and 1 million triangles. Panes draw in the terminal and the desktop app.

The mod's hooks and calls, as `claude plugin validate` reports them:

```
hooks: session.start, command.run{command=three-stats}, ui.render{component=Pane}
calls: $.clock.every, $.command.register, $.http.fetch, $.process.run, $.state.get, $.state.set, $.ui.open, $.ui.panes, $.ui.resolve
```

## Optional connections

- A browser Claude can drive (the desktop app's built-in browser, Claude in Chrome, or a Playwright MCP server) for the visual check. Without one Claude says the scene was not looked at.
- A fal MCP server for AI-generated 3D models, and a Blender MCP server for modelling and export. `assets` uses them when present.
