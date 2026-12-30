---
name: materials
description: "Three.js surfaces and image effects: built-in and custom materials, GLSL and TSL shaders, bloom, depth of field, ambient occlusion, anti-aliasing and upscaling. Use when a surface should look different, needs a shader, glows, looks like plastic, or the picture smears, ghosts, flickers or shimmers in motion."
---

# Materials, shaders, post-processing

Checked against three.js r188.

The renderer decides the language. WebGLRenderer runs `ShaderMaterial`, `onBeforeCompile` and `EffectComposer`. WebGPURenderer runs node materials written in TSL and a `RenderPipeline`; none of the three WebGL tools works there.

| The task | Read |
| :-- | :-- |
| Choose or tune a built-in material, transparency, stencil, clearcoat, glass | [references/materials.md](references/materials.md) |
| Write a shader or patch a built-in material, in GLSL or TSL | [references/shaders.md](references/shaders.md) |
| Add a screen effect or change the effect chain | [references/postprocessing.md](references/postprocessing.md) |
| `traa` or `taau`, rendering below output resolution, ghosting, smearing or shimmer in motion | [references/temporal-upscaling.md](references/temporal-upscaling.md) |
| Ground, walls, asphalt, fur or hair that must hold up close to the camera | [references/realistic-surfaces.md](references/realistic-surfaces.md) |

A mesh that is black or missing under WebGPU and fine under WebGL: load `visual-qa` and read its `webgpu-only-failures.md`.

## Rules that hold for every shader

- **Extend a built-in material when the surface should take light, shadow and fog.** A fully custom shader is for unlit or stylised effects.
- **Pick the uniform's home by how it changes.** Shared by the scene: `uniform(v).setGroup(renderGroup)`. Different per object: a plain `uniform()`. Never changes: a constant. A plain uniform holding a shared value is uploaded once per object and frame.
- **Displace from `positionLocal`**, which already carries skinning, morphs and instancing. With temporal anti-aliasing the displacement must also write `positionPrevious`.
- **Create nodes once per kind of material and reuse them.** three.js recognises equal graphs by node identity, not by content, so building the same graph per object generates its shader text again each time, on the main thread.
- **Color goes through three's output step once**: `OutputPass`, or the `RenderPipeline` default. A color map needs `SRGBColorSpace`.
- **Open the page after every new shader, blend mode or attribute, in the renderer that ships.** Compile errors appear only in the browser console.
