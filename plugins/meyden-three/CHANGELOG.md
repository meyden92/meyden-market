# Changelog

## 1.0.2

- Plugin paths in skills and agents are in double quotes, in `!` lines, commands and `allowed-tools` alike. A plugin synced from claude.ai lives under `~/Library/Application Support/…`, and an unquoted path split at that space.

All notable changes to meyden-three.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [semver](https://semver.org).

## [1.0.1] - 2026-12-17

### Changed

- Skills target three.js r187. The materials example sets `iridescenceThicknessMinimum` and `iridescenceThicknessMaximum` in place of the deprecated range array; the lighting example registers SunLight with `SunLight.registerNode(SunLightNode)`. Each skill lists the old form under Common Mistakes.
- Outdated-API rules for the r187 changes: `ColorManagement.fromWorkingColorSpace`/`toWorkingColorSpace` and the TSL `transformedNormal*` nodes (removed), `iridescenceThicknessRange` and `renderer.library.addLight` (deprecated), `CubeUVReflectionMapping` (removed).
- The `rgbe-loader` and `detect-support-async` rules match only calls and imports, so comments and three.js's own deprecated method no longer trigger them.

## [1.0.0] - 2026-12-17

### Changed

- Renamed from `threejs-knowledge` to `meyden-three`. Skills, agents and commands are now invoked as `meyden-three:…`; install with `/plugin install meyden-three@meyden` and replace `threejs-knowledge@meyden` in `enabledPlugins`.

## [0.3.1] - 2026-12-17

### Changed

- `plugin.json` drops `$schema`, which claude.ai strips with an "unrecognized key" warning on every
  sync.

## [0.3.0] - 2026-12-17

### Changed

- `three-check` and `three-stats` moved from `bin/` to `scripts/`, because claude.ai refuses plugins
  with a top-level `bin/`. They are no longer on PATH: the skills, `performance-auditor`, the
  PostToolUse hook and the `/three-stats` pane call them as `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`.
  Permission rules naming the bare commands no longer match.

## [0.2.0] - 2026-12-08

### Changed

- `build` delegates when a part needs a lot of context of its own, instead of a fixed role table
  and a mandatory plan. The `visual-qa` loop stops after three rounds; `visual-critic` runs once,
  on the final frames, only for work the user judges by eye.
- `scene-builder`, `shader-artist` and `asset-engineer` preload one skill each and load the other
  topic skills when the task needs them.
- Dropped checks the PostToolUse hook already makes (manual `three-check`, "fix it before
  continuing") and per-fix re-captures in `visual-qa` and `debugging`; `asset-generation` checks
  an incoming model once.
- Rules carry their reason: the renderer switch in `shader-artist`, headset limits in `xr`.
  `xr` targets r186 like the other skills.

## [0.1.0] - 2026-11-15

### Added

- 13 topic skills for three.js r186: fundamentals, geometry, materials, lighting, textures, animation, loaders, shaders, postprocessing, interaction, performance, react-three-fiber, asset-pipeline.
- Workflow and topic skills: build, visual-qa, debugging, physics, world-generation, asset-generation, xr, audio, upgrade.
- Agents: scene-builder, shader-artist, asset-engineer, performance-auditor, visual-critic.
- SessionStart hook that reports the project's three.js stack and points Claude at the build skill.
- PostToolUse hook and `three-check` executable that flag outdated three.js API (26 rules, gated by the installed release).
- `three-stats` executable with a page probe, and the `/three-stats` pane showing live frame stats.
