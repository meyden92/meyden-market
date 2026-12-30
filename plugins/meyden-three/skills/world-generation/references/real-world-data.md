# Rebuilding a real place

From one project: a village rebuilt from open data at walking height.

## Sources and rights

Official building models (LoD2), terrain at 1 m, surface model, aerial images, OpenStreetMap, Overture. Check the licence of each source and show the credits in the app. Nothing may be derived from Google imagery. Mapillary (CC BY-SA) is for looking only.

## Coordinates

- Subtract an origin in the middle of the area. y points up, z is minus north.
- Tile borders carry the same values on both sides.
- Terrain triangles split each quad as the height lookup does, or things float.
- Class maps load with `NoColorSpace` and `NearestFilter`.

## Survey, then build

1. **Write down per plot what stands there**, with source and a mark for uncertain. Build from the list.
2. **Compare from above** at the same scale beside the aerial image.
3. **Walk every street at eye level.** From above all was right; on the ground, paths to front doors, driveways, front gardens and boundaries were missing.
4. **Corrections are data of their own**, applied by the generator. Generated files are never edited by hand; regenerate on conflict.
5. **Mark what is invented.** The word of a user who knows the place beats the source.

## What aerial images fool you with

| Taken for | Really |
| :-- | :-- |
| Hedge | A thin fence |
| Fence | A hedge with its shadow |
| Solar panels | The shadow of a gable: 917 of 1,841 were wrong |
| Tree | Power lines |
| Shrub | Cars and pools |
| Hill | Terraces |

Tall parts lean outward. Light and dark roof halves are sun. Measure green relative to the road, because aerial images have a color cast. Take ground tint from them only after removing cars and shadows.
