# Light for large worlds and small characters

From one village game with a 30 cm character on three r188 (fanless Apple M5 laptop). *Reported* marks another project's findings (Green Earth, Apple M1 Max), not reproduced.

## Sun shadows

`SunLight` has two cascades. For a small character and a whole village at once that was too few. What worked:

- Three cascades around the camera plus one map for moving things, split into 3 × 3 tiles: the centre for the character (1.8 m across), eight for the nearest vehicles.
- Snap maps to whole texels, or edges crawl.
- `material.shadowSide = THREE.DoubleSide`. With the default, light leaks at house corners and wall bases.
- Give bias in texels: 1.1 along the normal, 0.6 in depth, plus a share for slope. Skip the lookup on faces turned away from the sun.
- Dither between cascades over 2.5 % of the range.
- Redraw at most one map per frame: near, then far, then middle. Measure a map's age in time, not frames, or faster machines redraw more often. The sun moves the map only from 0.1° on.
- A near 4096 map full of foliage cost 25 ms every second frame. A third fewer filter samples saved 4.6 ms (measured once).
- Instances rotated in the shader need `receivedShadowPositionNode`. Moving cloth reads its shadow slightly offset toward the sun, or it shades itself in blocks.
- Walls of a single layer lit from behind cast no shadow. Triangles a kilometre long make the depth imprecise.
- Shadow-only casters are separated by `layers`, not by `colorWrite = false`, which still writes depth into the main image.

## Soft shadows

- **With temporal anti-aliasing:** noisy sampling is fine, the history cleans it up. Read raw depth (`compareFunction = null`, nearest filter) on a Vogel disk: 5 samples to probe, then 14 to search and 16 to filter, only inside penumbras.
- **Without it** the grain of three's `PCFShadowMap` filter (five samples rotated by screen noise) stays visible. A tent filter with four or nine hardware comparisons is smooth; set it through `light.shadow.filterNode`. *Reported:* ±0.2 ms.
- Fade the map's edge out with `smoothstep(0.32, 0.495)` from the centre. *Reported.*

## Indirect light

- `scene.environment` is one value for the whole scene. A field of 128 × 128 m that follows the camera and stores visible sky and light bounced off walls and ground grounds objects; only large bodies contribute.
- Bounced light tints. Subtract its grey part, or white fringes appear.
- Occlusion under eaves taken from a height image greyed whole walls; keep its range short.
- Before turning knobs, output each light term alone as a color.

## Night

- **Dozens of lamps are one light.** Each `PointLight` costs in every material. Bake a 10 m grid that names the lamps per cell, with the distance to the nearest wall in 128 directions; only the nearest get real shadows in a shared atlas. `ClusteredLighting` is the ready-made alternative, not tried here.
- **Windows:** lit, dark and tint at random per room, a painted room with a curtain behind the glass. Tilt each pane slightly, or all reflect the same.
- **Time of day is one function** `apply(mood)` with interpolated values. Spread sky and sky light over 16 frames; refresh the environment at most every 150.
- The light direction must move continuously. Switch from sun to moon while the intensity is exactly 0, or a line sweeps across the ground.
- Exposure adapts in 0.4 s toward bright and 2 s toward dark. *Reported.*

## Panes and beams

- Keep glass panes at least 5 mm apart when meshes are quantized to about 1 mm.
- Light cones in haze have a closed formula along the view ray and need no ray marching; a falloff of `(1 - d²/R²)⁴` leaves no edge. *Reported.*
