---
name: build
description: "Any three.js, React Three Fiber, WebGL or WebGPU work: building, changing, fixing, speeding up or reviewing a scene, game, model viewer, configurator, shader, particles or 3D background. Load it before reading or writing 3D code, even when the user does not say three.js. It names the other skills and agents the task needs."
---

# Three.js work, start to finish

The user states a goal. You choose the skills and agents; never ask the user which to use.

## 1. Read the stack

The session-start note from this plugin states the three release, React Three Fiber, the renderer and installed helpers. When it is absent (new project, or three added mid-session), read `package.json` and the entry file yourself.

- **No project yet**: Vite with the newest `three`. Use React Three Fiber only when the user asks for React or the page is already a React app.
- **Renderer**: keep the one the project uses. For a new project choose `WebGPURenderer` with TSL when the work centres on custom shading, compute or heavy post-processing, and `WebGLRenderer` when it depends on `ShaderMaterial`, `EffectComposer` passes or a library that needs them. State the choice and the reason in one line.
- **Installed release below the skills' target**: check an API in `node_modules/three` before using it.

## 2. Load the topic skills

Your knowledge of three.js is older than the installed release, and wrong API often fails silently: a black mesh, a warning, a slow frame. So load each skill whose row matches, with the Skill tool, **before the first write to 3D code**, and read the reference file it names for the task. Their names start with `meyden-three:`. When the task later moves into another row, load that skill then. After a compaction, load again what you still need.

| The task involves | Skill |
| :-- | :-- |
| Camera, renderer, resize, lights, shadows, geometry, instancing, picking, controls, labels | `scene` |
| Models, textures, HDR files: load, compress, generate, stream, export | `assets` |
| Material choice, GLSL or TSL, bloom and other screen effects | `materials` |
| Smearing, ghosting or shimmer in motion | `materials` |
| Clips, skeletons, walking, follow camera, collisions, physics | `motion` |
| Terrain, forest, grass, water, sky, city, real places, open worlds | `world-generation` |
| React components for the scene | `react-three-fiber` |
| Low frame rate, stutter, long loads, growing memory | `performance` |
| Something black, missing, flickering or wrong, also only under WebGPU | `visual-qa` |
| The user finds it generic, cheap or unrealistic | `visual-qa` |
| VR, AR, headsets | `xr` |
| Sound in the scene | `audio` |

**Done when** you have written one line to the user naming the skills you loaded, or that the change touches no three.js API (a text, a game rule, a number).

## 3. Delegate when it pays

Do the task yourself unless it has parts that each need a lot of context you would otherwise carry (custom shading, model optimization, a large scene build, a performance measurement). Then dispatch agents in parallel, each with the files it owns, the stack facts from step 1 and what done looks like. Two agents never write the same file, because concurrent edits overwrite each other. Available: `meyden-three:scene-builder`, `meyden-three:shader-artist`, `meyden-three:asset-engineer` (each writes its own files), `meyden-three:performance-auditor` (measures, edits nothing) and `meyden-three:visual-critic` (step 5).

## 4. Build

- Every object created at runtime has an owner that disposes its geometry, materials and textures.
- Numbers that shape the look (camera, light intensities, colors, sizes) sit together at the top of the file or in one config object, so a later request to adjust them is a one-line edit.
- The hook `three-check` reports outdated API in what you just wrote, through Write, Edit or Bash. Fix what it reports before continuing; `"${CLAUDE_PLUGIN_ROOT}/scripts/three-check" <dir>` scans a whole project.

## 5. Verify by looking

Code that compiles is unverified. Load `visual-qa` and run its loop: start the page, capture frames, read the console, read the frame stats. A project's own capture script does the capturing; the skill says what to look for. Fix what it finds and repeat, at most three rounds. Dispatch `visual-critic` only for work the user will judge by eye (a hero scene, a look, an effect), once, on the final frames with the user's brief, instead of judging them yourself; fix its hard failures and report the rest.

**Done when** the scene runs with an empty error console, a frame was captured after the last edit and matches the request, and the report to the user says what was looked at and names anything that could not be checked.
