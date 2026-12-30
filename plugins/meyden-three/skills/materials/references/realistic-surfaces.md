# Surfaces that hold up close

From one game whose camera hangs 30 cm above the ground, judged on screenshots against photos. Frame times: fanless Apple M5 laptop.

Too clean reads as cheap. Uneven plaster, rounded edges, dirt at the foot of a wall, single tiles in another tone and wear gained more than higher texture resolution.

## Ground and walls

- **Albedo first.** Plaster around 0.7, asphalt 0.15 to 0.22, grass around 0.1. Wrong values cannot be repaired with light.
- **Roughness from height and wear:** stone tops polished, joints matt. Dry asphalt below 0.6 looks wet.
- **Bring ground textures to one mean brightness, then tint.** Cracks and moss take color and relief from the same mask.
- **Paving in the shader:** each stone its own tone, bevel and joint. Fade joints out with distance per axis, or they turn to moiré. Stones that tilt by more than 0.1° flash while walking.
- **Roads as a distance field**, from which kerb, gutter and edge follow.
- **Parallax only in the first metres:** 20 layers up to 3.5 to 7 m, 40 layers up to 6 to 12 m on high settings. Depth beyond 5 mm hides the joints. Clamp the view-angle cosine at 0.14.
- **Near gravel as real stones** in three levels. Wheel ruts modelled in the mesh beat every texture.
- **In the distance color carries the relief,** because normal maps average out in the mips. Length lost when normals are averaged can be turned into roughness (reported by another project).
- **Derivatives are cheap, texture reads are not:** `dFdx`/`dFdy` cost nothing measurable, four extra reads 6 ms.
- Offsetting texture reads along the normal tears at edges.
- **Against visible tiling:** read the texture twice, once at its size, once eight times larger and rotated (reported by another project).
- **Variation between neighbours:** within about 34 m no two houses share color, roof and door. Give each trait its own random stream, so that adding shutters does not reshuffle the doors.

Looked wrong: dark patches in wheel ruts, dry earth as base tone, even rust. Rust stays dark.

Check: enlarge three random spots to 200 % and redo what looks like plastic.

## Fur and hair

- Shells (9 near, 6 from 1.5 m, 2 from 6 m) plus single hairs on the outline (64,000 near), faded out by 5 to 10 m. No fur in the shadow map.
- `specularIntensity` around 0.12. Too much white gloss turns black fur brown, so check dark colors too.
- Strand lighting after Marschner in Karis' approximation goes into a subclass of `PhysicalLightingModel` returned from `setupLightingModel()`: white gloss outside, tinted gloss inside, sun through the outline hairs. Lower scattered light to 0.78, or the fur gets too bright. Its frame time was not measured.
- Contrast in brightness, not per color channel.
- Frayed fur came from geometry and skin weights, not from the shader.
