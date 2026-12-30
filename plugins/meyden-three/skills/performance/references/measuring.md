# Measuring so that the result means something

The same build varied by up to a factor of two between runs on the laptop this comes from (fanless Apple M5). A difference counts only when it survives alternation.

## Compare two versions

1. Same camera, same resolution, same light, fixed quality. Turn dynamic resolution off.
2. Alternate: old, new, old, new. After four minutes of load the laptop was 10 % slower, so one run after the other measures heat.
3. Close every other tab and program that uses the GPU. A second 3D page cut the frame rate to a half or a third.
4. Report median, 95th percentile and longest frame. Test each view that matters; a change can win one and lose six.
5. Compare the pictures too. A speed-up that changed the image is a different feature.

The probe that `"${CLAUDE_PLUGIN_ROOT}/scripts/three-stats" start` serves does the alternation while the page renders as usual:

```javascript
const probe = await import("http://127.0.0.1:47186/probe.js");
const result = await probe.compare({
  a: () => setVariant("old"),
  b: () => setVariant("new"),
  rounds: 4, // a, b, a, b, ...
  frames: 120, // measured per turn
  settle: 30, // skipped after each switch
  timer: new THREE.GPUTimer(renderer), // optional, WebGPURenderer from r188
});
// { a: { median, p95, longest, gpuMedian, frames }, b: { ... }, difference, spread }
```

A variant must really change the shader. A flag in `material.userData` does not; without a matching `customProgramCacheKey` or `needsUpdate` both turns measure the same program.

`difference` smaller than `spread` is noise.

## GPU time

`GPUTimer` (r188, WebGPURenderer) times what lies between `begin()` and `end()`:

```javascript
const timer = new THREE.GPUTimer(renderer); // after await renderer.init()
timer.begin();
renderer.render(scene, camera);
const gpu = await timer.end(); // null without timestamp support
if (gpu) console.log(gpu.delta); // milliseconds
```

- Passes overlap on Apple GPUs, so their times add up to more than the frame. Compare a pass with itself, never sum passes.
- The browser can run ahead of the GPU. Take the larger of frame interval and GPU time.
- `three/addons/inspector/Inspector.js` shows passes, memory and the TSL graph without extra packages.
- Uncap the browser with `--disable-frame-rate-limit --disable-gpu-vsync` to see time below one refresh.

## Memory

Walk the same loop three times. At one fixed spot per round, force garbage collection and note `renderer.info.memory`. Growth from round two to round three is a leak; growth in round one is loading. Reloading a tab many times also piles up memory, so open a new tab for a series.

## Check the instrument

Make sure the test mode runs the feature under test. A step-by-step mode that quietly switched culling off made one whole series worthless.

## Without a GPU

Software rendering makes frame times meaningless. CPU time can still be measured: replace the WebGL draw calls with empty functions and record a CPU profile over the DevTools protocol. A headless browser with a large scene needs 4 to 8 GB, so run one at a time.
