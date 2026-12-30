# Small first, sharp later

Use this when textures dominate the first load or the upload stalls a frame. Built in one village game (three r188); the gain in load time was not measured. Before it, the first visit took 80.6 s and 490 MB (one run).

- **Ship a second, small version of every texture** with a quarter of the edge length. All of them together were 27 instead of 436 MB. Start with those.
- **Swap the sharp image into the same texture object** (`texture.image = sharp; texture.needsUpdate = true` after `texture.dispose()`, because the size changed). The materials notice nothing.
- **A shader that reads a fixed mip level must move with the swap:** `level = log2(edge / wantedPixels)`, held in a uniform and set again.
- **Start all downloads at once** from a list written at build time. Put a hash in the file name for permanent caching and a Brotli version beside each compressible file.
- **Upload in portions**, about 3 MB per frame. A texture of 80 to 106 MB in one frame is a visible hitch.
- **Drop the CPU copies after the upload.** That saved about 800 MB, 3.9 to 3.1 GB. The price: after a lost device everything must be loaded again.
- **KTX2 stays compressed on the GPU** at about a quarter of the memory.
- **Texture arrays** (`DataArrayTexture`, or a KTX2 array) hold many same-size maps in one binding, which also helps against WebGPU's limit of 16 textures per shader.
- **Cut-out textures far away:** averaged alpha turns distant trees into lumps or empties them. Scale alpha per mip so that coverage stays the same, or bake from full-size alpha.
- **Data in PNG:** a browser may multiply color by alpha and destroy the values. Store data without alpha or as packed bytes. Load class maps with `NoColorSpace` and `NearestFilter`.
