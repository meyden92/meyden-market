# Sky, water and large terrain

Almost all of this is *reported* by Green Earth, a walkable planet in three.js r188 on an Apple M1 Max. It was not reproduced, and no licence was found, so take the ideas and write your own code. Lines marked *built* come from a village game (fanless Apple M5 laptop).

## Sky and clouds

- Let a weather map decide where cloud noise applies at all; the same map gives the cloud shadows. *Built:* use the sky's own formula for the shadows and evaluate it once per pixel while compositing; with ground fog 41.1 instead of 36.9 ms.
- Half resolution, 36 steps offset by the golden ratio, 85 % history: about 30 instead of 60 ms from inside the cloud layer. Skip the step toward the sun where the cloud covers less than 0.004.
- Whole sky on a map, one strip redrawn per frame: looking around is free, 0.4 to 0.55 ms.
- Include ozone beside Rayleigh and Mie, or the zenith turns olive at sunset. Compute air in front of the ground per vertex.
- Height fog has a closed formula. *Built:* ground fog needs height and open land from a coarse map, thinner near the camera.
- Static grain of half a color step hides banding in a clear sky.
- `SkyMesh` and `Sky`: `turbidity` is deprecated since r188; multiply `mieCoefficient` by turbidity / 2.

## Water

- Four wave fields with edges of 701, 127, 29 and 7.1 m. The lengths share no divisor, so no repetition shows.
- Waves smaller than a pixel become roughness, or the distance glitters.
- Foam from the compression of the surface, fading slowly.
- Depth color by absorption per metre (0.45, 0.11, 0.075 for red, green, blue) over twice the path. Fade the shore over 0.5 m.
- Shade water only where there is water: 48 to 8 ms.
- *Built:* a mirrored second render with refraction and caustics took a pond to 119 ms on the laptop, so keep it for strong GPUs and use screen-space reflection elsewhere. Systems with their own culling must know the mirrored view.
- Puddles that both CPU and shader must know: the same formula in both places, and a test that compares them.

## Terrain

- One 64 × 64 grid instanced over a quadtree with skirts at the edges. The mesh carries the outline, the pixel reads relief from the height map. The same map on the CPU serves camera and feet.
- Stop dividing below an error of 2.5 pixels, 4 on phones, which saves 40 % of the triangles there.
- A tile holds only the deviation from its mean color, so distance and nearness match without tuning.
- New ground types through a table, not new shader code.
- Rivers: stream-power erosion with an implicit solver and Priority-Flood for sinks. Compare in Float32, or the loop never ends.
- Fix seams in the data, not by covering them in the mesh.
