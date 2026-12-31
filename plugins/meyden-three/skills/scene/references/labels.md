# Labels, tooltips, HTML in the scene

In React use drei's `Html` and `Text` instead; the `react-three-fiber` skill has their limits.

## Choose the kind

| Kind | Size on screen | Hidden behind objects | Use it for |
| :-- | :-- | :-- | :-- |
| `CSS2DObject` | constant, in CSS pixels | no, needs a ray test | Names, tooltips, hotspots, buttons |
| `CSS3DObject` | perspective, tilts with the scene | only through a cut-out mesh | Web pages, video, iframes, forms on a surface |
| `Sprite` with a canvas texture | perspective, faces the camera | yes | Many short labels; labels in VR or in a recording |
| `TextGeometry` | real geometry | yes | Signs and logos ([geometry.md](geometry.md)) |

CSS labels are HTML above the canvas. They are missing from canvas screenshots, post-processing and VR sessions; use sprites there. Both CSS renderers work over a WebGLRenderer or a WebGPURenderer canvas, and only at 100% browser zoom.

## CSS2D labels

```javascript
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

const labelRenderer = new CSS2DRenderer(); // a second renderer that only positions HTML elements
labelRenderer.setSize(window.innerWidth, window.innerHeight); // again on every resize
labelRenderer.domElement.style.cssText += "position: absolute; top: 0; pointer-events: none"; // lets picking and controls reach the canvas
document.body.appendChild(labelRenderer.domElement);

const element = document.createElement("div");
element.textContent = "Pump 3";
const label = new CSS2DObject(element);
label.position.set(0, 1.2, 0); // in the mesh's space, so it follows the mesh
mesh.add(label);

// each frame, after renderer.render(scene, camera)
labelRenderer.render(scene, camera);
```

- A clickable label needs `element.style.pointerEvents = "auto"`.
- The renderer writes `transform`, `display` and `z-index` on the element every frame. Hide a label with `label.visible = false`, and put your own transforms and animations on a child element.
- **Removing a parent leaves its labels frozen on the page**, because only the removed object itself is cleaned up. Before removing a mesh or a model: `mesh.traverse((child) => child.element?.remove())`.

### Hide labels behind objects

```javascript
const raycaster = new THREE.Raycaster();
const origin = new THREE.Vector3();
const anchor = new THREE.Vector3();

function updateOcclusion(label, occluders) { // simple shapes: this casts one ray per label
  camera.getWorldPosition(origin);
  label.getWorldPosition(anchor);
  raycaster.far = origin.distanceTo(anchor) - 0.01; // ignore what lies behind the label
  raycaster.set(origin, anchor.sub(origin).normalize());
  const hidden = raycaster.intersectObjects(occluders, false).length > 0;
  label.element.style.opacity = hidden ? "0.15" : "1";
}
```

Run it when the camera or an occluder moved. The anchor must lie outside the occluder, or its own mesh hides it.

## CSS3D: a page on a surface

`CSS3DRenderer` and `CSS3DObject` (`three/addons/renderers/CSS3DRenderer.js`) apply the full 3D transform; `CSS3DSprite` always faces the camera. One CSS pixel is one world unit, so scale the object down, for example by 0.001 for a 1000 px page one unit wide.

To let meshes pass in front of the page:

1. Put the CSS layer under the canvas, and make the canvas transparent: `alpha: true` on WebGLRenderer, no `scene.background`.
2. Cut a hole where the page is: a `PlaneGeometry` mesh with the page's position and size and `new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending })`. It writes transparent pixels and depth.
3. The canvas now takes every pointer event. To use the page, set `renderer.domElement.style.pointerEvents = "none"` and attach the camera controls to an element that contains both layers.

## Sprite labels

Draw the text on a canvas, wrap it in a `CanvasTexture` with `SRGBColorSpace`, and show it on a `Sprite` whose scale has the canvas's aspect ratio. `sizeAttenuation: false` on the `SpriteMaterial` keeps one size at every distance; `depthTest: false` with a high `renderOrder` draws the label over everything. A removed label frees `sprite.material.map` and `sprite.material`.
