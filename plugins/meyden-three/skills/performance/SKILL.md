---
name: performance
description: "Slow three.js scenes: low frame rate, stutter, freezes when something new appears, long loads, growing memory, crashes on phones. Use when a 3D scene is slow, janky or heavy, and before optimizing anything, to find the bottleneck."
---

# Three.js performance

Checked against three.js r188. A fix for the wrong bottleneck does nothing, so measure first, change one thing, measure again.

## 1. Set the budget

Take the target from the project: its documents, its quality settings, the user. Without one, use the frame time of the target display (16.7 ms at 60 Hz, 33 ms at 30 Hz) on the weakest device that must run it. Draw calls and triangles have no universal limit; they are clues to a frame time that is too long.

## 2. Find the class

| Test | Result | The limit is |
| :-- | :-- | :-- |
| Render at 160 × 90 | much faster | pixels: fill rate, shader cost, overdraw |
| Render at 160 × 90 | same | vertices, shadow maps or CPU |
| `performance.now()` around the frame's work | close to the frame time | CPU: draw calls, uploads, scripts |
| Average fine, longest frame bad | | stutter: compiles, uploads, garbage |
| `renderer.info.memory` grows on each round trip | | a leak |

Then hide parts of the scene one at a time. A part that saves little when it is gone is not worth optimizing.

## 3. Read for that class

| Class | Read |
| :-- | :-- |
| Draw calls, triangles, memory, disposal, renderer counters | [references/draw-calls-and-memory.md](references/draw-calls-and-memory.md) |
| Pixels, cut-out foliage, uploads per object, hidden objects, resolution that follows load, quality levels | [references/frame-cost.md](references/frame-cost.md) |
| Freezes and uneven frames | [references/stutter.md](references/stutter.md) |
| Comparing two versions, GPU time, tests on battery or in the cloud | [references/measuring.md](references/measuring.md) |
| The public API is not enough | [references/r188-internals.md](references/r188-internals.md) |

**Done when** the change was measured against the old version in alternation, on a named device and resolution, the median, 95th percentile and longest frame are reported, and the picture was compared to show it did not change.
