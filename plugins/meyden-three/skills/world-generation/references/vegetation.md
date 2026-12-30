# Plants

From one village game (three r188, WebGPURenderer, fanless Apple M5 laptop). *Reported* marks another project (Green Earth, Apple M1 Max), not reproduced.

## Close up

- **Single folded leaves instead of flat twig cards** were the largest visible step: 5 before, 6.5 after in a blind comparison. The bush grew from 16,772 to 402,528 triangles; its frame time was not measured. Build the leaves from the cards at load time and keep the cards for shadows.
- Trees need gaps between branch groups and leaves in real size. Shrubs are rods with an open outline. Hedges take single leaves in front and darker cards behind.
- Vertex colors carry three values: light inside the crown, randomness per leaf, height for the wind.
- Two growth forms per species and a deformation per tree in the shader; after that repetition is hard to see.

## Distance

- Cards of the middle level as small as the near leaves (0.23 to 0.34 m), or leaves seem to double in size at the switch.
- **Far trees as an atlas** with color, normal and depth from eight directions, crown self-shadow from depth. They look like lumps when mips average the alpha: bake from full-size alpha without MSAA and dither the coverage.
- Atlases pay off only when the mesh is expensive. *Reported:* 100,000 trees of 470 triangles took 16 ms as meshes and 45 ms as impostors.
- Thin out in a fixed random order and widen what remains (up to 1.6 ×), so the forest keeps its density. *Reported.*
- Leaves never thinner than about 2 pixels; plants a few pixels high get one mean color. *Reported.*

## Grass

- Sort blades by rank. With distance draw only the start of the list.
- None under cars, taller along posts and walls.
- Paint the share of blades that was left out onto the ground as color. Blades and color together keep the coverage, and the transition disappears. *Reported.*
- Grass costs vertices, not pixels; index the blades.
- **Trail:** a map of 512 × 512 cells of 8 cm moves with the player, wrapped around, two channels for direction with its length as strength. All plants read it. Grass rises again in 90 s; recompute every 0.25 s and only touched cells.
- Culling blades in a compute shader is open: another project does it, no before and after is known.

## Fields and color

- Crops: single plants near, behind them a surface with rows from which some stand out. Awns are lines facing the camera, at least a pixel wide.
- Large color differences from noise in world coordinates. Fade its fine tiles out in the distance, or a checkerboard appears.

## Wind

Temporal anti-aliasing smears plants unless they report their motion: `materials` skill, `temporal-upscaling.md`. *Reported:* one travelling gust map read by GPU and CPU; at 2 cm height wind blows half as strong.

## Cost

Cut-out leaves: `performance` skill, `frame-cost.md`.

Looked wrong or gained nothing: raised relief on distant meadows (crumpled cloth), strong row relief (corrugated iron), cards cut along the leaf edge.
