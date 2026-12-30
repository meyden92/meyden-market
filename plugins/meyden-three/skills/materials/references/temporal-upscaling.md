# TRAA and TAAU under WebGPURenderer

Both jitter the camera, keep a history image and blend it with the new frame along motion vectors. `traa()` works at output resolution. `taau()` also upscales, so the scene can be drawn with fewer pixels. Built and tuned in one village game on r188; items marked *untested* were only read about.

## Setup

```javascript
import * as THREE from "three/webgpu";
import { mrt, output, pass, velocity } from "three/tsl";
import { taau } from "three/addons/tsl/display/TAAUNode.js";

const renderer = new THREE.WebGPURenderer({ antialias: false }); // MSAA must be off
await renderer.init();

const renderPipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);
scenePass.setMRT(mrt({ output, velocity }));
scenePass.setResolutionScale(0.8); // per edge: 64 % of the pixels
renderPipeline.outputNode = taau(
  scenePass.getTextureNode("output"),
  scenePass.getTextureNode("depth"),
  scenePass.getTextureNode("velocity"),
  camera,
);
```

The image builds up over about 30 frames. Take screenshots after that, not before.

## Order of effects

1. Scene at low resolution into color, velocity and, for occlusion, the indirect light as its own target.
2. Ambient occlusion on the indirect light only. On the whole image it dirties sunlit surfaces.
3. Contact shadows, cloud shadows, reflections, haze, ground fog, light shafts.
4. Exposure. Applied later, the history thresholds differ between day and night.
5. TAAU on compressed color, `c / (1 + max(c))`, expanded again afterwards. Single bright pixels flicker otherwise.
6. Bloom, blur of the distance, tone mapping, grading, vignette, grain.
7. Rain, snow, particles and heat shimmer after TAAU. The history erases small fast things.

## Report motion

The velocity output knows about object transforms, skinning, morphs and instancing. Whatever a `positionNode` adds, it does not know. Without `positionPrevious` the history assumes the undisplaced position and everything smears. Fur shells, wheels and shader-rotated instances need it too.

```javascript
import { If, cameraPosition, positionPrevious } from "three/tsl";

// Displaced in the shader but standing still
export const still = (position) => {
  const at = position.toVar();
  positionPrevious.assign(at);
  return at;
};

// Moving in the wind: the same formula with last frame's wind travel. Beyond 14 m the motion is below a pixel.
export const swaying = (position, shift, world = position) => {
  const now = position.add(shift(travel)).toVar();
  const before = now.toVar();
  If(world.sub(cameraPosition).length().lessThan(14), () => {
    before.assign(position.add(shift(travelBefore)));
  });
  positionPrevious.assign(before);
  return now;
};
```

`shift` maps wind travel to an offset; `travel` and `travelBefore` are uniforms in `renderGroup`. Accumulate `travel += speed * delta` on the CPU: `time * speed` jumps in phase when the wind picks up. Keep sway below about one cycle per second, faster motion reads as jitter at 30 fps.

Things that only glow (stars, halos) write 0 to velocity with additive blending. How to set blending per target: `visual-qa` skill, `webgpu-only-failures.md`.

A reflection carries the motion of the reflected object, not that of the water surface.

## History

- After a camera jump of more than about 8 m or a change of light, reset the history: `taau` has no public reset in r188, so keep an adapted copy of the node (MIT) when the project needs one.
- An adapted copy also allows: history age in the alpha channel with the neighbourhood mean for fresh pixels, a Catmull-Rom history read (linear blurs flowers in the wind), and a wider `varianceGamma` so thin stalks survive.
- *Untested:* `useMotionDepthTest`, added after r188, is described as meant for follow cameras.

## Thin and small things

- Widen poles and wires to at least 1.15 output pixels in the vertex shader; fade out hair thinner than a pixel.
- Size particles from the image height.
- Moving things of a few pixels vanish even with correct velocity. Draw them after TAAU.
- Textures look soft at low resolution. Multiply the derivatives for `.grad()` by 0.6 × the resolution scale.

## Reading the fault

| You see | Cause |
| :-- | :-- |
| Blotches that clear after seconds | history, not lighting |
| Dark grain only in motion | wrong velocity: hold the pose, move the camera for 40 frames, compare |
| A trail behind plants | `positionPrevious` missing |
| Sharp when still, soft when walking | history rejected too often: draw its age as a color |
| Particles or birds missing | drawn before TAAU |
