# Private hooks in three r188

Everything here reaches into private parts of WebGPURenderer and was read in the source of r188. Use one only when the public API was measured and is not enough, keep it in one file of the project, and guard it with a test that fails when the private member is gone. Re-check on every three.js upgrade.

## Count textures per shader

WebGPU allows 16 sampled textures per shader stage by default. The 17th leaves the picture empty or black. Lights already use several (shadow maps, environment, probes). The `three-stats` probe exports this as `countTextures(renderer)`:

```javascript
for (const drawn of renderer._objects._renderObjects) {
  const names = drawn.getBindings().flatMap((group) =>
    group.bindings.filter((b) => b.isSampledTexture).map((b) => b.texture?.name));
  if (names.length > 16) console.error(drawn.material?.name, names);
}
```

## Skip idle texture matrices

r188 recomputes the UV matrix of each texture per object and frame. This skips textures that do nothing with it:

```javascript
const proto = THREE.TextureNode.prototype;
const transform = proto.getTransformedUV;
proto.getTransformedUV = function (uv) {
  const { repeat, offset, rotation, matrixAutoUpdate } = this.value;
  const plain = matrixAutoUpdate && repeat.x === 1 && repeat.y === 1 && offset.x === 0 && offset.y === 0 && rotation === 0;
  return plain ? uv : transform.call(this, uv);
};
```

The choice is made when the shader is built. A texture whose `repeat`, `offset` or `rotation` changes later must have a non-default value before its first draw.

## Compile in the background

`renderer._pipelines.getForRender(renderObject, promises)` with an array as second argument creates the pipeline asynchronously and pushes its promise. Try the public `compileAsync(object, camera, scene)` first.

## Upload in portions

`renderer._geometries.initGeometry(geometry)` and `renderer._attributes.update(attribute, type)` upload before the first draw, so that a large mesh can be spread over frames.

## Stop the walk through a static subtree

```javascript
// call again after moving the object
export function standing(object) {
  THREE.Object3D.prototype.updateMatrixWorld.call(object, true);
  object.updateMatrixWorld = () => {};
}
```

It saved about 2 % of script time, measured without a GPU. `matrixAutoUpdate = false` is the first step.
