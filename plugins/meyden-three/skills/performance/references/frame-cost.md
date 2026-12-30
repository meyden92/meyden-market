# What a frame costs, and how to spend less

Unless marked otherwise, numbers were measured in one third-person village game (7,000 buildings, WebGPURenderer, three r188) on a fanless Apple M5 laptop at 1600 × 900, pixel ratio 2, target 33 ms. Read them as orders of magnitude. *Reported* means another project's figures, not reproduced: Green Earth, a walkable planet in three.js, on an Apple M1 Max.

## Contents

[Uploads per object](#uploads-per-object) · [Cut-out materials](#cut-out-materials) · [Resolution that follows the load](#resolution-that-follows-the-load) · [Vertices and small triangles](#vertices-and-small-triangles) · [Hidden objects](#hidden-objects) · [CPU](#cpu) · [What single effects cost](#what-single-effects-cost) · [Quality levels](#quality-levels) · [Tried without gain](#tried-without-gain)

## Uploads per object

A plain `uniform()` belongs to `objectGroup`: when it changes, every object that uses the material uploads its buffer again. `uniformArray()` uploads per object and frame even without a change. Moving shared values to `renderGroup` cut about 8,500 uploads per frame and brought script time from 22 to 13.4 ms, the largest single CPU gain in that project.

```javascript
import { renderGroup, sharedUniformGroup, uniform, uniformArray } from "three/tsl";

// The same for the whole scene (sun, wind, player position): one upload per render call
export const shared = (value, type) => uniform(value, type).setGroup(renderGroup);

// A list that rarely changes: upload only when its content did
const quiet = sharedUniformGroup("quiet");
export const quietList = (values, type) => {
  const node = uniformArray(values, type);
  const { updateBuffer } = node;
  let last;
  node.updateBuffer = () => {
    updateBuffer.call(node);
    if (last?.every((v, i) => v === node.value[i])) return;
    last = node.value.slice();
    quiet.needsUpdate = true;
  };
  return node.setGroup(quiet);
};
```

`quietList` compares by value, so it suits arrays of numbers; vectors mutated in place compare as equal. Values that differ per object (`onObjectUpdate`) stay plain uniforms.

## Cut-out materials

`discard` stops the GPU from rejecting hidden pixels early, so every covered leaf is lit in full.

- Draw closed surfaces first and cut-outs after them.
- Set `alphaTest` or `maskNode` only on parts that have holes. A material with a discard is slow even where it discards nothing, so give a fade-out mask only to the plants that are fading.
- Sort large overlapping cards front to back and drop covered ones. In crop fields this brought lit layers per pixel from 8.3 to 1.8.
- Depth first, color second: draw the cut-out once into depth only, then again with `EqualDepth` and no discard. A flower bed went from 40 to 36 ms. *Reported:* one view 10 ms faster, six of eight views 1.5 to 10 ms slower. Measure several views before keeping it.

```javascript
import * as THREE from "three/webgpu";
import { context } from "three/tsl";

// Returns the depth-only material for a second mesh with the same geometry and transform, drawn first (lower renderOrder)
export function splitCutout(material) {
  const depth = new THREE.MeshBasicNodeMaterial({ colorWrite: false, side: material.side });
  depth.maskNode = material.maskNode;
  depth.positionNode = material.positionNode;
  material.maskNode = null;
  material.depthWrite = false;
  material.depthFunc = THREE.EqualDepth;
  // both passes must produce bit-identical depth, or holes appear
  depth.contextNode = material.contextNode = context({ invariant: true });
  return depth;
}
```

## Resolution that follows the load

Render fewer pixels when frames run late and let temporal upscaling fill them in (`materials` skill, `temporal-upscaling.md`). Built and checked in use; its gain was not measured on its own.

- Steps as a share of the pixels: 1, 0.87, 0.75, 0.64, 0.55, 0.47. `scenePass.setResolutionScale()` takes the edge factor, the square root of that.
- Judge every 40 frames and skip the 12 after a change. A frame is late above 1.25 × the target; more than 20 % late frames is one step down. Ignore frames over 160 ms, they are loading.
- Check that it helps. If four steps gain less than 4 %, pixels are not the limit: return to full resolution and rest for 30 judgements.
- Double the wait after each failed step up, from 4 to 64 judgements, or the picture oscillates.
- Judge by frame interval, not by GPU pass times. Hold the resolution fixed for screenshots and measurements.

On a meadow 28 % fewer pixels saved 5 of 46 ms: grass costs vertices.

## Vertices and small triangles

*Reported*, all of it:

- GPUs shade in 2 × 2 blocks, so triangles of a pixel or two cost more than their area. Stopping refinement at a minimum triangle size took one view from 34.6 to 24.9 ms.
- On Apple GPUs every value passed from vertex to fragment stage costs. Going from 14 to 6 varyings took 63.4 to 48 ms. World position can be rebuilt from depth.
- Indexing grass blades took 3 million vertices to 1.4 million and 4.6 to 0.8 ms.
- `texture(map).level(l)` with `l = 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) * size * size)` instead of `.grad(dx, dy)`: 1.0 against 1.8 ms on ground textures, at the price of anisotropic filtering.
- Bounding spheres that fit tightly saved 7 to 12 %.

## Hidden objects

Frustum culling keeps what stands behind a house. For a town, read back a coarse depth image (48 × 30 cells, nearest and farthest depth each) and skip meshes that lie wholly behind it. From a yard this took 790 draw calls to 348; along open streets it saved 0 to 22 %. Frame time was not measured.

- Reading depth back takes 150 to 200 ms on the laptop, so reproject the last two results into today's camera and drop results older than 700 ms. Unknown cells count as visible.
- Keep a margin of 0.3 m plus 2 % of the distance. Cells behind moving things count as open.
- Discard the results after a camera jump. Culled objects still cast shadows. Turn it off for mirrors and second views.
- 48 cells × 16 bytes is 768 bytes a row, a multiple of WebGPU's 256-byte row alignment, so no padding has to be removed.

## CPU

- `matrixAutoUpdate = false` on everything that stands still.
- Profile before guessing. The worst hitch while walking was a height lookup that tested every ditch in the map on each call; an 8 m grid fixed it. A CPU profile showed it at once, the frame rate did not.
- Frames that alternate between 30 and 40 ms read as stutter. Heavy work every second frame lowers the average and feels worse; spread it evenly instead.

## What single effects cost

| Part | ms |
| :-- | --: |
| Sun shadows, drawing and reading the maps | 13 |
| Grass, 2 of it reading shadows | 8 |
| Anisotropic filtering of all textures | 6.4 |
| Four extra texture reads in a wall material, close up | 6 |
| Sky-light probes | 5.5 |
| Contact shadows and light shafts | 3.5 |
| GTAO | 3.3 |
| Screen-space reflections | 0.6 |

A split of 33 ms that worked: light, shadows and image effects 14, trees and hedges 5, ground and grass 5, buildings 2, props 2, character 2, reserve 3.

An effect at strength 0 still runs. It is off when its code is not in the shader.

## Quality levels

Pick the level from the GPU name and let the user change it. Bake its constants into the shaders at load and restart on a change. Say which levels were never measured on the hardware they are meant for. Starting points; only the laptop column was measured:

| | Laptop | High | Maximum |
| :-- | :-- | :-- | :-- |
| Shown / rendered pixels, millions | 4 / 2.6 | 6 / 5 | 8.3 / 8.3 |
| Shadow maps near, middle, far | 2048, 4096, 4096 | 4096 each | 8192 each |
| Redrawn every n frames | 2, 6, 90 | 1, 3, 45 | 1, 2, 30 |
| Shadow sample factor | 0.5 | 1.5 | 2 |

*Reported:* phones throttle by 40 to 50 % after about ten minutes, and an iPad lost the device at about 280 MB of buffers.

## Tried without gain

- Sorting all plants of a village front to back: 0 ms.
- Meshlets for existing meshes: half the triangles, no time saved. *Reported:* 9.7 against 71 ms for a million identical trees. They pay off for very many copies of one dense mesh.
- 1,200 instead of 2,000 leaf cards: no difference.
- Keeping foliage shadow maps and shifting them with the wind: at most 7 %.
