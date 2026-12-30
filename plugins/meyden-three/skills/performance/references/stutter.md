# Freezes and uneven frames

Numbers were measured in one village game (three r188, WebGPURenderer, fanless Apple M5 laptop) unless marked *reported*.

Find the cause of the longest frame in a performance trace first: a shader compile, an upload, a long script or garbage collection. An automatic drive through the scene that logs new pipelines and the longest frame makes the test repeatable.

## Shaders compiled on first sight

New pipelines caused freezes of up to 1.6 s. After a warm-up behind the loading bar none was created on the way and the longest frame was 67 ms; the warm-up took 13 s.

- **Draw every material once for real**, including hidden ones, every shadow map and every pass. `compileAsync(scene, camera)` covers the main pass; shadow and auxiliary passes still compile on first use.
- **Group by material and spread over frames** inside `setAnimationLoop`, at most 16 pipelines at a time.
- **A variant is a new shader.** The same material with other attributes, another `receiveShadow` or another number type compiles again. Stand-ins for the warm-up need exactly the attributes of the real mesh.
- **Keep one user of each pipeline alive.** three.js releases a pipeline with its last render object, so unloading the last tree makes the next tree compile again. A stand-in that stays in memory prevents it.
- **Load late objects with `renderer.compileAsync(object, camera, scene)`** and add them when the promise resolves.
- **Per-tile textures without new shaders:** clone the material and read the texture through `materialReference("map", "texture")`, so the graph stays the same.
- **Redraw environment maps into the same texture.** *Reported:* swapping the texture rebuilt about 85 shaders and took half a second.
- `WebGLRenderer`: `compileAsync` during loading, see [draw-calls-and-memory.md](draw-calls-and-memory.md).

**Done when** the drive through the scene creates zero new pipelines.

## Uploads

- A texture of 80 to 106 MB uploaded in one frame is a visible hitch. Upload before showing, about 3 MB per frame, and keep single attributes under 3 MB. `renderer.initTexture(texture)` uploads a texture ahead of its first use.
- Give instance pools a fixed size and park unused instances out of view. *Reported:* growing a pool re-uploads all of it, 30 to 60 ms.

## Scripts

- Budget 2.5 ms per frame for building and attaching objects. Work that takes more than 3 ms in one piece goes to a worker, with an `AbortSignal` for when the camera has moved on.
- Allocate vectors and matrices outside the loop; garbage shows up as a regular spike.
- Shift expensive updates so that they fall on different frames: one shadow map per frame, the sky spread over 16.

## Uneven pacing

Frame times that alternate feel worse than a slower steady rate. *Reported, untested here:* measure the display's refresh and draw only every second or third tick; it helps once nearly every frame meets that target.

## Loading screens

Animate the loading screen with CSS `transform` and `opacity` only: these keep running while the main thread is blocked.
