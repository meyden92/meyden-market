# Changelog

## [1.1.1] - 2026-12-31

Compared with [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills). The additions were checked against the source of r188 and of the packages they name, except `n8ao`, which is marked as not tried.

### Added

- `scene`: reference `labels` (CSS2D, CSS3D and sprite labels, hiding behind objects, cleanup).
- `assets`: reference `exporting` (GLB, STL, USDZ, OBJ, PLY, screenshots).
- `motion`: interpolation between physics steps, colliders from a glTF, limits of the `RapierPhysics` addon.
- `xr`: WebGPURenderer in a session, the `local` space of `ARButton`, grabbing, `iwer` for tests in vanilla projects.
- Smaller additions on probe grids, LOD crossfades, ambient occlusion settings, request priority, splats and hidden-tab audio.

### Fixed

- The WebGPU backend merges consecutive BatchedMesh instances of one geometry; it does not issue one draw per instance.
- Points are one pixel wide on both backends of WebGPURenderer, not only on WebGPU.
- `renderer.setEffects()` passes the frame delta, so FilmPass works there.
- `info.memory` counts compressed textures at their compressed size.
- A `LightProbeGrid` has one probe per world unit and axis by default, not size + 1.
- AR needs no `alpha: true`, and a plain background color does not cover the camera feed.

## [1.1.0] - 2026-12-30

### Changed

- **21 skills became 11.** With many plugins installed Claude Code cuts the descriptions of rarely used skills, and those were never loaded. The names below are gone; their content is in the `references/` of the new skill:
  - `scene`: fundamentals, geometry, lighting, interaction
  - `assets`: loaders, textures, asset-pipeline, asset-generation
  - `materials`: materials, shaders, postprocessing
  - `motion`: animation, physics
  - `visual-qa`: visual-qa, debugging
- Descriptions are shorter and start with the words that should trigger them.
- `build` requires the topic skills before the first write to 3D code and a line naming the ones loaded.
- Skills and lint rules target three.js r188. `LightProbe` has no effect any more, and the WebGL passes for ambient occlusion, reflections and TAA are removed.
- Shared TSL uniforms go into `renderGroup`; `shader-artist` no longer turns every tunable into a uniform.
- `three-check` also reports what a Bash command wrote. Before, it saw only Write and Edit.
- The budget of `visual-qa` and the `/three-stats` pane comes from the project; the old fixed values are the fallback.
- `visual-critic` accepts reference photographs and compares two pictures blind.

### Added

- References from a large WebGPU game: `temporal-upscaling`, `realistic-surfaces`, `lighting-at-scale`, `texture-streaming`, `character-control`, `frame-cost`, `stutter`, `measuring`, `r188-internals`, `webgpu-only-failures`, `capture-and-compare`, `art-direction`, `open-world`, `vegetation`, `real-world-data`, `sky-water-terrain`.
- `probe.js` exports `compare`, `countTextures` and `probeMaterial`.
- Ten lint rules, eight for r188 and two for silent WebGPU failures. A rule can be limited to files that match an expression (`file`).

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
