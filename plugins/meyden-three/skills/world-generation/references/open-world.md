# Worlds that do not fit in memory

From one game: 29 km² of a real village with 7,000 buildings, three r188, WebGPURenderer, fanless Apple M5 laptop. *Reported* marks another project (Green Earth).

## Structure

- **Tiles of 250 m.** Each layer (houses, plants, props) divides them into cells of 250, 125 or 62.5 m, and each cell has levels with a distance `until`.
- **The old part stays until the new one is ready**, or the ground flashes through.
- **Store geometry relative to the cell corner.** At kilometre coordinates 32-bit floats are too coarse and vertices tremble.
- **Distant view baked ahead** in coarse cells for the whole area. A near cell hides its distant part only when all its layers have arrived. Around it a horizon from a coarse height model, and an invisible wall at the edge.
- **Distant instances of one kind** in a data texture, one draw per material.
- **Colliders** only within about 60 m, registered with their cell.
- **View distance as a user setting** (300, 600, 1,200 m, all). The far plane moves in and haze closes between 35 and 94 % of it, in front of the lower sky too. At 300 m 32 instead of 21 to 25 fps on a loaded laptop. Read the far distance from a shared uniform, never a constant in a shader, and scale celestial bodies with it.
- **Level changes without a pop:** `LOD.transition = true` (r188) crossfades, but only with a hysteresis per level and `lodDither()` in every material; the `performance` skill's `draw-calls-and-memory.md` has the setup. Not tried here.

## Loading while moving

- Budgets, uploads and shader warm-up: `performance` skill, `stutter.md`.
- Cancel work through an `AbortSignal` when the player has moved on.
- A house missing right after a jump while its shadow is there: its shader is still compiling.
- When a cell leaves, call `geometry.dispose()` **and** `object.dispose()` on every mesh that was drawn. Without the second, memory grew on every round trip under WebGPURenderer.
- Small textures first: `assets` skill, `texture-streaming.md`.

**Done when** an automatic drive across the world creates no new shader, shows no frame above the project's limit, and a third round trip leaves `renderer.info.memory` where the second did.

## Caching a generated world

*Reported:* store the finished world in IndexedDB under a key made of the seed and a hash of the generator's source, so a code change invalidates old worlds by itself. 1.1 instead of 8.5 s.
