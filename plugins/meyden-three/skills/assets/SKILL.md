---
name: assets
description: "3D models, textures and HDR skies for three.js: finding, generating, loading, compressing, streaming and exporting them. Use when a model or texture must be added, is missing, loads slowly or fails, looks washed out, or is too large, or when the user should download a model, a printable file or an image of the scene."
---

# Models, textures, environments

Checked against three.js r188.

| The task | Read |
| :-- | :-- |
| Load glTF, OBJ, FBX, USD, splats or HDR; progress, cloning, disposal | [references/loaders.md](references/loaders.md) |
| Color spaces, UVs, filtering, canvas and data textures, render targets, KTX2 | [references/textures.md](references/textures.md) |
| Inspect, validate or shrink a glTF with gltf-transform; gltfjsx | [references/asset-pipeline.md](references/asset-pipeline.md) |
| The asset does not exist yet: CC0 libraries, image-to-3D, Blender | [references/asset-generation.md](references/asset-generation.md) |
| Save a model as GLB, STL, USDZ, OBJ or PLY, or the scene as an image | [references/exporting.md](references/exporting.md) |
| Textures make the first load long, stall a frame on upload, or fill memory | [references/texture-streaming.md](references/texture-streaming.md) |

## Rules that hold for every asset

- **Color textures take `SRGBColorSpace`, data textures keep `NoColorSpace`.** GLTFLoader sets this; TextureLoader does not. A washed-out texture is almost always this.
- **Compression decides the loader.** A Draco file needs `setDRACOLoader`, meshopt needs `setMeshoptDecoder`, KTX2 needs `setKTX2Loader` with `detectSupport(renderer)` called after `renderer.init()`. The decoders ship with three; a path pinned to another release breaks them.
- **Equirectangular HDRs need `mapping = EquirectangularReflectionMapping`** before they become `scene.environment` or `scene.background`; the renderer prefilters them itself.
- **Clone a skinned model with `SkeletonUtils.clone`**; `clone()` leaves every copy on the first skeleton.
- **Look at an asset before using it**: `npx @gltf-transform/cli inspect model.glb` for triangles, texture sizes and clips, and its bounding box for scale and origin.
- **Generation costs money.** Name the model, the count and the price, and wait for the user's yes.
