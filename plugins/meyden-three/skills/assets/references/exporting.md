# Exporting: model files and images from the browser

All exporters live in `three/addons/exporters/`. They read CPU-side geometry and materials, so they work with both renderers.

| Exporter | Returns | Keeps | Use it for |
| :-- | :-- | :-- | :-- |
| `GLTFExporter` | `parseAsync()` → ArrayBuffer with `binary: true`, else a JSON object | hierarchy, PBR materials, textures, skins, morphs, clips, instancing | Anything that is loaded again |
| `STLExporter` | `parse()` → DataView with `binary: true`, else string | triangles only | 3D printing |
| `USDZExporter` | `parseAsync()` → Uint8Array | standard materials, textures, clips | AR Quick Look on iPhone and iPad |
| `OBJExporter` | `parse()` → string | positions, normals, UVs, material names | Old tools |
| `PLYExporter` | `parse()` → ArrayBuffer with `binary: true`, else string | vertices with colors, merged into one mesh | Scans, point clouds |

`EXRExporter` and `KTX2Exporter` write render targets and data textures, `DRACOExporter` a single compressed geometry. Only `GLTFExporter` writes the instances of an InstancedMesh; the others write its geometry once.

## glTF

```javascript
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

function download(data, filename, type = "application/octet-stream") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000); // after the browser has read it
}

const glb = await new GLTFExporter().parseAsync(model, { binary: true, animations: gltf.animations });
download(glb, "model.glb", "model/gltf-binary");
```

- Export the object you mean, not the scene: lights, helpers and gizmos go along with it.
- Clips live outside the object, so they are lost unless passed in `animations`.
- Invisible objects are left out; `onlyVisible: false` includes them.
- Standard, Physical and Basic materials export as they are, other built-in ones are approximated with a warning. A `ShaderMaterial`, an `onBeforeCompile` patch or a TSL node slot has no place in glTF: bake the look into textures first.
- KTX2 textures must be decompressed, or the exporter throws. Import `* as TextureUtils` from `three/addons/utils/WebGLTextureUtils.js`, or `WebGPUTextureUtils.js` under WebGPURenderer, and call `exporter.setTextureUtils(TextureUtils)`. `USDZExporter` has the same method.
- Shrink the result with gltf-transform ([asset-pipeline.md](asset-pipeline.md)).

## STL for printing

STL has no units. Slicers read millimetres with Z up; a three.js scene is usually in metres with Y up:

```javascript
import { STLExporter } from "three/addons/exporters/STLExporter.js";

function toPrintableSTL(object) {
  const root = new THREE.Group();
  root.add(object.clone());
  root.scale.setScalar(1000); // metres to millimetres
  root.rotation.x = Math.PI / 2; // Y up to Z up
  root.updateMatrixWorld(true);
  return new STLExporter().parse(root, { binary: true }); // a DataView, goes straight into a Blob
}
```

- STL, OBJ and PLY write `matrixWorld` as it stands. Call `updateMatrixWorld(true)` first, or an object moved since the last render exports at its old place.
- These three include invisible meshes; remove what should not be printed.
- The surface is written as it is. A printable part must be closed, without holes or overlapping shells.

## USDZ for Quick Look

`await new USDZExporter().parseAsync(model, { quickLookCompatible: true })`. One unit is one metre in the room, so give the model its real size. Materials other than Standard and Physical give a warning and poor results. Textures are capped at `maxTextureSize`, 1024 by default.

## An image of the scene

The browser clears the drawing buffer after it presents a frame, so a screenshot taken later is empty. Read the canvas in the same task as the render, with no `await` in between; `preserveDrawingBuffer` is then not needed:

```javascript
renderer.render(scene, camera);
renderer.domElement.toBlob((blob) => download(blob, "scene.png", "image/png"));
```

For a fixed output size, set pixel ratio 1, the target size and the camera aspect, render, read, and restore all three.
