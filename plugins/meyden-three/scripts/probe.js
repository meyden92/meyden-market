// Frame-stats probe, served by `three-stats` at /probe.js. Dev only.
// attach(renderer) samples the renderer once per frame, keeps the latest sample on
// window.__threeStats and posts it to the collector twice a second. `budget` is the project's own limit
// ({ frameMs, calls, triangles }, each optional); the /three-stats pane marks values past it.
const endpoint = new URL("./stats", import.meta.url).href;

export function attach(renderer, { budget } = {}) {
  const info = renderer.info;
  info.autoReset = false; // count every render call of a frame (shadows, passes), not only the last
  let frames = 0;
  let worst = 0;
  let last = performance.now();
  let windowStart = last;
  let frameInfo = { calls: 0, triangles: 0, points: 0, lines: 0 };

  function tick(now) {
    const delta = now - last;
    last = now;
    frames += 1;
    worst = Math.max(worst, delta);
    const render = info.render;
    frameInfo = {
      calls: render.drawCalls ?? render.calls,
      triangles: Math.round(render.triangles),
      points: render.points ?? 0,
      lines: render.lines ?? 0,
    };
    info.reset();
    if (now - windowStart >= 500) {
      const elapsed = now - windowStart;
      const sample = {
        url: location.href,
        at: Date.now(),
        fps: Math.round((frames * 1000) / elapsed),
        frameMs: Number((elapsed / frames).toFixed(2)),
        worstFrameMs: Number(worst.toFixed(2)),
        ...frameInfo,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        programs: info.programs?.length ?? null,
        backend: renderer.isWebGPURenderer ? (renderer.backend?.isWebGPUBackend ? "webgpu" : "webgl2 (WebGPURenderer)") : "webgl2",
        width: renderer.domElement?.width ?? null,
        height: renderer.domElement?.height ?? null,
        pixelRatio: renderer.getPixelRatio?.() ?? null,
        ...(budget && { budget }),
      };
      window.__threeStats = sample;
      fetch(endpoint, { method: "POST", body: JSON.stringify(sample), keepalive: true }).catch(() => {});
      frames = 0;
      worst = 0;
      windowStart = now;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// Runs variants a and b in turns (a, b, a, b, ...) and compares their frame intervals, so that heat and
// background load hit both alike. Pass `timer: new THREE.GPUTimer(renderer)` (three r188, WebGPURenderer)
// to get GPU time as well. The page keeps rendering through its own loop.
export async function compare({ a, b, rounds = 4, frames = 120, settle = 30, timer = null }) {
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const turns = { a: [], b: [] };
  for (let round = 0; round < rounds; round += 1) {
    for (const [name, activate] of [["a", a], ["b", b]]) {
      await activate();
      let last = 0;
      for (let i = 0; i < settle; i += 1) last = await nextFrame();
      const intervals = [];
      const pending = [];
      for (let i = 0; i < frames; i += 1) {
        timer?.begin();
        const now = await nextFrame();
        if (timer) pending.push(timer.end());
        intervals.push(now - last);
        last = now;
      }
      const gpu = (await Promise.all(pending)).map((result) => result?.delta).filter(Number.isFinite);
      turns[name].push({ intervals, gpu });
    }
  }
  const quantile = (values, q) => {
    const sorted = [...values].sort((x, y) => x - y);
    return sorted.length ? Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(2)) : null;
  };
  const summary = (list) => {
    const all = list.flatMap((turn) => turn.intervals);
    return {
      median: quantile(all, 0.5),
      p95: quantile(all, 0.95),
      longest: quantile(all, 1),
      gpuMedian: quantile(list.flatMap((turn) => turn.gpu), 0.5),
      frames: all.length,
    };
  };
  // how far the medians of equal turns lie apart: a difference below this is noise
  const spread = Math.max(...Object.values(turns).map((list) => {
    const medians = list.map((turn) => quantile(turn.intervals, 0.5));
    return Math.max(...medians) - Math.min(...medians);
  }));
  const result = { a: summary(turns.a), b: summary(turns.b) };
  return { ...result, difference: Number((result.b.median - result.a.median).toFixed(2)), spread: Number(spread.toFixed(2)) };
}

// Lists drawn materials that bind more textures than one shader stage may (16 by default in WebGPU).
// Reads private members of WebGPURenderer, checked against three r188. Call it after a frame was drawn.
export function countTextures(renderer, limit = 16) {
  const drawn = renderer._objects?._renderObjects;
  if (!drawn) throw new Error("countTextures needs WebGPURenderer and the private members of three r188");
  const worst = new Map();
  for (const renderObject of drawn) {
    const names = renderObject.getBindings().flatMap((group) =>
      group.bindings.filter((binding) => binding.isSampledTexture).map((binding) => binding.texture?.name || "(unnamed)"));
    const key = renderObject.material?.name || renderObject.material?.type || "(material)";
    if (names.length > (worst.get(key)?.count ?? -1)) worst.set(key, { material: key, count: names.length, textures: names });
  }
  const list = [...worst.values()].sort((x, y) => y.count - x.count);
  return { limit, over: list.filter((entry) => entry.count > limit), highest: list[0] ?? null };
}

// Draws one material in real or software WebGPU without the rest of the scene and reads the pixels back.
// Appends a canvas with the result to the page. `empty` is true when nothing was drawn or all of it is black.
export async function probeMaterial(THREE, material, { geometry = new THREE.SphereGeometry(1, 48, 24), mrt = null, prepare = null, wait = 1000 } = {}) {
  const size = 256; // 256 px * 4 bytes is a multiple of WebGPU's 256-byte row alignment
  const renderer = new THREE.WebGPURenderer();
  await renderer.init();
  if (!renderer.backend.isWebGPUBackend) throw new Error("probeMaterial: this browser has no WebGPU, the renderer fell back to WebGL 2");
  const errors = [];
  renderer.backend.device.addEventListener("uncapturederror", (event) => errors.push(event.error.message));
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(2, 3, 4);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x444444, 1), new THREE.Mesh(geometry, material));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 3.6);
  const names = mrt ? Object.keys(mrt.outputNodes) : ["output"];
  const target = new THREE.RenderTarget(size, size, { count: names.length });
  target.textures.forEach((texture, index) => { texture.name = names[index]; });
  if (mrt) renderer.setMRT(mrt);
  await prepare?.({ renderer, scene, camera });
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  await new Promise((resolve) => setTimeout(resolve, wait)); // pipelines and textures arrive late
  renderer.render(scene, camera);
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const image = new ImageData(size, size);
  let lit = 0;
  for (let i = 0; i < size * size * 4; i += 4) {
    if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 0) lit += 1;
    for (let c = 0; c < 3; c += 1) image.data[i + c] = 255 * (pixels[i + c] / 255) ** (1 / 2.2);
    image.data[i + 3] = 255;
  }
  canvas.getContext("2d").putImageData(image, 0, 0);
  document.body.append(canvas);
  renderer.dispose();
  return { empty: lit === 0, litShare: Number((lit / (size * size)).toFixed(3)), errors };
}
