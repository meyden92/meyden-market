---
name: scene
description: "Three.js scene basics: camera, renderer, render loop, resize, lights, shadows, environment light, geometry, instancing, clicking and dragging objects, camera controls, labels and HTML in the scene. Use when setting up or changing what is in a scene, how it is lit, how the user moves around it, or when objects need names, tooltips or hotspots."
---

# Scene, light, geometry, interaction

Checked against three.js r188. The reference files hold the working examples, for WebGLRenderer and for WebGPURenderer with TSL.

| Before you write | Read |
| :-- | :-- |
| A new scene, or a change to camera, renderer, resize, loop or cleanup | [references/fundamentals.md](references/fundamentals.md) |
| Custom vertex data, merged, instanced or batched meshes, points, lines, 3D text | [references/geometry.md](references/geometry.md) |
| A light, a shadow, an environment map, baked probes | [references/lighting.md](references/lighting.md) |
| Picking, controls, gizmos, drag, selection | [references/interaction.md](references/interaction.md) |
| Names, tooltips, hotspots, a web page or iframe in the scene | [references/labels.md](references/labels.md) |
| Shadows for small characters in a large world, dozens of lamps, windows at night, a day cycle, soft shadows without temporal anti-aliasing | [references/lighting-at-scale.md](references/lighting-at-scale.md) |

## Rules that hold in every scene

- **One loop.** `renderer.setAnimationLoop(animate)` awaits the async WebGPU init and runs XR frames; `requestAnimationFrame` does neither. Time comes from `THREE.Timer` with `timer.connect(document)` and `timer.update()` first in the frame; `Clock` is deprecated.
- **One three.js in the bundle.** WebGL projects import from `three`, WebGPU projects from `three/webgpu` and `three/tsl`. A second installed copy, usually from a nested dependency, gives a black picture; `npm ls three` shows it.
- **Light has units.** Point and spot lights take candela, so useful values run from tens to hundreds. Directional, ambient and hemisphere intensities are plain multipliers. `LightProbe` has no effect since r188.
- **Shadows need four switches**: `renderer.shadowMap.enabled`, `light.castShadow`, `mesh.castShadow`, `mesh.receiveShadow`, plus a shadow camera fitted to the area.
- **Static things say so.** `matrixAutoUpdate = false` followed by one `updateMatrix()`.
- **What you create, you dispose**: geometry, material, each texture, and the drawn object itself with `object.dispose()`. Under WebGPURenderer the last one is what frees the mesh data.
