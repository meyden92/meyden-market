---
name: visual-qa
description: "Look at a running three.js scene and judge it: screenshots, console, frame stats. Use after every change to a 3D scene, when it is black, empty, flickering, wrong or broken after an upgrade, when only WebGPU shows a fault, or when the user finds it generic, cheap or unrealistic."
---

# Visual QA for three.js scenes

| Situation | Read |
| :-- | :-- |
| Black, empty, wrong colors, shadow artefacts, z-fighting, context loss | [references/debugging.md](references/debugging.md) |
| Fine under WebGL, black, missing or wrong under WebGPU; a new shader, blend mode or attribute | [references/webgpu-only-failures.md](references/webgpu-only-failures.md) |
| The user says it looks generic, cheap or not real | [references/art-direction.md](references/art-direction.md) |
| Checks that repeat: fixed cameras, pixel comparison, slow or GPU-less machines | [references/capture-and-compare.md](references/capture-and-compare.md) |

## The loop

1. **Serve the page.** Use the project's dev script (`npm run dev`, or the script `package.json` names). For a single HTML file with an import map, `python3 -m http.server` in its folder; a `file://` URL cannot load modules. Run it in the background and read the URL from its output.
2. **Open it in a browser you can drive.** Take the first that this session has:
   1. Built-in browser tools (`mcp__Claude_Browser__*`): `preview_start` or `navigate`, then `computer` with `action: "screenshot"`, `read_console_messages`, `javascript_tool`.
   2. Claude in Chrome (`mcp__claude-in-chrome__*`) or a Playwright or Chrome DevTools MCP server.
   3. Playwright already installed in the project: a short script that opens the URL, waits, and saves a screenshot. Headless Chromium needs `--enable-unsafe-swiftshader` for WebGL and, for WebGPU, `--enable-unsafe-webgpu --ignore-gpu-blocklist --enable-features=Vulkan --use-webgpu-adapter=swiftshader`. Software WebGPU loses the device on large scenes: check those in WebGL and single materials as `webgpu-only-failures.md` describes. Software rendering makes frame rates meaningless.

   With none of these, say so in the report and hand the user the URL and what to look for. Never report a scene as checked that you did not see.
3. **Wait for the scene.** Loading models and compiling shaders takes time; a frame captured early shows an empty canvas. Wait until the load finishes (a flag the app sets, the loading UI disappearing, or `window.__threeStats` reporting draw calls above zero), then capture. With temporal anti-aliasing (`traa`, `taau`) let another 30 frames pass, or you judge the image while it builds up.
4. **Capture the views that matter**: the default view, each state the request named (hover, open, night mode, after an interaction), and for animated scenes enough frames across the motion to show pops, sliding and restarts. Resize once to a phone-sized viewport when the page is meant for phones.
5. **Read the console.** Any error fails the run. Read warnings too: three.js reports deprecated API, missing textures, shader compile failures and exceeded uniform limits there.
6. **Read the frame stats** ([below](#frame-stats)) when the scene is heavy, animated or the request mentions speed.
7. **Judge each frame** against [What to look for](#what-to-look-for), fix what fails, and capture again once the fixes are in, from step 3. Stop after three rounds and report what still fails.

**Done when** the last capture was taken after the last edit, the console holds no error, and no frame shows a defect from the list below.

## Frame stats

`three-stats` reports what the renderer does per frame.

```bash
"${CLAUDE_PLUGIN_ROOT}/scripts/three-stats" start     # starts the collector, prints the probe snippet
"${CLAUDE_PLUGIN_ROOT}/scripts/three-stats" latest    # newest sample as JSON
```

Attach the probe where the renderer is created (the snippet is dev-only and silent when the collector is off), reload the page, then read `"${CLAUDE_PLUGIN_ROOT}/scripts/three-stats" latest`: `fps`, `frameMs`, `worstFrameMs`, `calls` (draw calls), `triangles`, `geometries`, `textures`, `programs`, `backend`, canvas size and pixel ratio. The same sample is on `window.__threeStats` for `javascript_tool`. The probe sets `renderer.info.autoReset = false` and resets the counters itself each frame, so the counts cover shadow and post-processing passes. A background tab stops rendering; the page must be visible.

Leave the probe lines in place when the user works with the `/three-stats` pane; otherwise remove them when the work is finished.

Judge against the project's budget: its documents, its quality settings, what the user said. Without one, frame time must fit the display's refresh (16.7 ms at 60 Hz) on the development machine with room to spare; for phones, under 200 draw calls and 1 million triangles is a cautious start. `geometries` and `textures` stay flat while the scene idles; growth is a leak. Over budget, load `performance`.

## What to look for

- **Nothing or black**: empty canvas, black meshes, a canvas of zero size. Read [references/debugging.md](references/debugging.md).
- **Framing**: the subject is cut off, tiny, off-centre without intent, or hidden behind another object; the horizon tilts; the camera sits inside geometry.
- **Light and color**: blown-out whites, crushed blacks, flat unlit look, washed-out or over-saturated textures (a color-space error), color banding in gradients.
- **Shadows**: missing where the light demands one, detached from the object (peter-panning), striped surfaces (shadow acne), hard clipped edge where the shadow camera ends, blocky edges.
- **Surfaces**: z-fighting flicker between coplanar faces, faces missing from one side, stretched or mirrored textures, visible seams, jagged edges with no antialiasing, moiré on fine patterns.
- **Transparency**: objects drawn in the wrong order, a transparent object hiding what is behind it.
- **Motion** (across frames): pops, objects sliding against the ground, animation that restarts or freezes, a stutter visible as a `worstFrameMs` far above `frameMs`.
- **Layout**: canvas not filling its container, a stretched aspect after resize, blurry rendering on a high-density screen (pixel ratio 1), overlay UI misaligned with the scene.
- **The request itself**: every element the user named is visible and recognisable, in the style they asked for.

## Reporting

State what was captured (views, viewport sizes), the console result, the frame stats, what was fixed during the loop, and anything that could not be checked (audio, XR sessions, real-device performance).
