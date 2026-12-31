# Mesh cleanup

Generated and scanned meshes come dense, triangulated, in many islands and often with inner faces. Keep the original as an untouched copy: it is the source for baking and the reference for the silhouette.

| Where the mesh goes | Approach |
| :-- | :-- |
| Static prop | Clean, then decimate |
| Character that bends | Clean, remesh to quads, edge loops at the joints, then rig |
| 3D print | Voxel remesh to one closed solid |
| Flat or mechanical shape | Rebuild it from primitives; that is usually quicker than a repair |

## Clean

```python
import bmesh

def clean(mesh, merge):
    """merge: distance in metres, about 1/10000 of the model's size."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=merge)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
```

Too large a merge distance closes eyelids and fingers; compare a sheet before and after.

## Reduce

- **Decimate** (`obj.modifiers.new("Decimate", "DECIMATE").ratio = 0.1`) keeps UVs and silhouette and gives triangles. Its `DISSOLVE` type suits hard surfaces.
- **Voxel remesh** (`obj.data.remesh_voxel_size = size`, then `bpy.ops.object.voxel_remesh()`) closes holes and merges islands. UVs and sharp edges are lost, and parts thinner than one voxel disappear. Start at 1/200 of the largest dimension.
- **QuadriFlow** (`bpy.ops.object.quadriflow_remesh(target_faces=4000)`) gives quads that bend well. It fails on meshes that are not closed, so voxel remesh first. It reports a failure as a warning: compare the face count afterwards.
- After a remesh, a Shrinkwrap modifier with the original as target recovers the shape.

Take triangle limits from the project. Without any, spend them on the silhouette and on what the camera sees close up.

## UVs and baking

`bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.02)` in Edit Mode with all faces selected is enough for props. For characters, mark seams where they are hidden and unwrap.

To bake the original's detail onto the reduced mesh, in Cycles:

1. Give the reduced mesh a material with an Image Texture node holding a new image, and make that node active. Normal maps need `is_data=True` on the image.
2. Select the original, then make the reduced mesh active.
3. `bpy.ops.object.bake(type="NORMAL", use_selected_to_active=True, cage_extrusion=d)` with `d` about 1 to 2 % of the size. For colour: `type="DIFFUSE", pass_filter={"COLOR"}`.
4. Save the image to a file; an unsaved image is lost with the session. Then connect it.
5. Set the render engine back to what it was.

Black patches mean the cage is too small. Dark lines at island borders mean the margin is too small.
