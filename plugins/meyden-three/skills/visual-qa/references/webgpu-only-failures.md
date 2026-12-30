# Fine under WebGL, broken under WebGPU

In all these cases WebGL and the tests looked right. Every new shader, blend mode and attribute therefore needs one short start in real WebGPU, at every quality level. Read the console first: pipeline errors appear only there. Read in the source of three r188 or seen in one village game; the last table is reported by another project (Green Earth).

## Mesh or picture is black or missing

| Check | Reason | Fix |
| :-- | :-- | :-- |
| More than 16 textures in one shader stage | The default limit. Lights already use several: shadow maps, environment, probes | Pack channels, use a `DataArrayTexture`, tile shadow maps into one, move haze to its own pass. Count with `countTextures(renderer)` from the `three-stats` probe |
| "Vertex format not supported yet" | One normalized 8- or 16-bit value per vertex (`itemSize` 1) has no format | Float32, or four values in one attribute |
| "Value is infinite" from an `InstancedBufferGeometry` | `instanceCount` starts at `Infinity` | Set it to 0 when creating the geometry |
| `If(cond, () => a.assign(b))` | The arrow function returns the node, TSL turns it into `return`, the rest of the shader is lost. The console warns "Return statement used in an inline 'Fn()'" | Braces: `If(cond, () => { a.assign(b); })` |
| A varying assigned inside `If` in the vertex stage | Turned grass black in one game; a minimal test did not reproduce it | Compute into `toVar()` and assign the varying once, unconditionally |
| Two copies of three.js in the bundle | Objects of one copy are foreign to the other | `npm ls three` must show one version; deduplicate or alias it |
| First start under Vite after adding an addon | Vite bundles again mid-load | List the addon in `optimizeDeps.include` |
| Storage buffer over 134 MB (128 MiB) | Default binding limit | Pass `requiredLimits` to the renderer, taken from `adapter.limits` |
| A compute shader that fails to compile | Skipped, with a console error only | Read back one value after the first dispatch |

## Wrong color, glow or trails

- **Blending with several render targets.** The blend mode in a material's `mrtNode` is ignored; the pass decides. Outputs other than `output` do not blend unless told: `scenePass.setMRT(mrt({ output, velocity }).setBlendMode("velocity", new THREE.BlendMode(THREE.MaterialBlending)))`. Blending needs four output channels even when the target has two; otherwise the pipeline is not created.
- **Lambert and Phong** get no light from `scene.environment`. Use Standard materials.
- **`Points`** are one pixel wide. Use an instanced `Sprite`.

## Valid code with another meaning

Found only by comparing images with WebGL. *Reported.*

| Trap | Effect | Remedy |
| :-- | :-- | :-- |
| `discard` does not end the shader | Everything after it is still computed | Return after it, or wrap the rest in `If` |
| Position not marked invariant | Holes with `EqualDepth` | `contextNode = context({ invariant: true })` in both passes |
| `select()` evaluates both sides | The expensive branch always runs | `If` |
| Implicit derivatives inside a branch | Lines along the branch edge | Compute derivatives before the branch |
| `normalWorld` on double-sided materials | Flips on the back | Read the normal attribute for leaves and thin panels |
| Float32 texture with linear filter | Reads nothing on some GPUs | Half float |
| `instanceColor` | Multiplied into `colorNode` | Data passes write `fragmentNode` |

## An A/B test that shows no difference

A flag in `material.userData` does not change the shader. Set `customProgramCacheKey` and `needsUpdate`, or both sides run the same program.

## Checking a material without a GPU

Software WebGPU loses the device on large scenes; a page with one mesh runs in seconds. Check the whole scene in WebGL and single materials on a small dev page of the project:

```javascript
import * as THREE from "three/webgpu";
const { probeMaterial } = await import(/* @vite-ignore */ "http://127.0.0.1:47186/probe.js"); // after `three-stats start`
const result = await probeMaterial(THREE, material); // options: geometry, mrt (the game's own), prepare({ renderer, scene, camera })
document.title = JSON.stringify(result); // { empty, litShare, errors }
```

It draws the material twice into a render target, reads the pixels back and appends them as a picture, which works where the GPU canvas itself cannot be captured. Pass the game's `mrt` to catch blending and output faults. Start headless Chromium with the flags in the `visual-qa` skill.
