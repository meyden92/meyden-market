# Rigging

## Prepare the mesh

The mesh faces -Y, stands on z = 0, and has its scale and rotation applied; automatic weights and most rigs assume this. A- or T-pose with limbs apart and a slight bend in elbows and knees: weights bleed between parts that touch. Merge doubled vertices and remove loose ones ([mesh-cleanup.md](mesh-cleanup.md)).

## Build the skeleton

Measure joints on the mesh (bounding box, vertex slices) rather than guessing coordinates, and place bones from those numbers.

```python
import bpy

def build_rig(name, bones, collection):
    """bones: {name: (head, tail, parent or None, deforms)}, parents listed before children."""
    data = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, data)
    collection.objects.link(rig)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    try:
        for bone, (head, tail, parent, deforms) in bones.items():
            b = data.edit_bones.new(bone)
            b.head, b.tail, b.use_deform = head, tail, deforms
            if parent:
                b.parent = data.edit_bones[parent]
    finally:
        bpy.ops.object.mode_set(mode="OBJECT")
    return rig
```

- A root bone at the origin that does not deform lets the game or an action move the whole model.
- For games, use as few bones as the motion needs. Rigify (`addon_utils.enable("rigify")`) suits film-style control rigs; its generated rig has far more bones than an engine wants, so export only the deform bones.
- Mirrored names end in `_l`/`_r` or `.L`/`.R`; Blender's mirror tools read both.

## Weights

**Rigid parts** (wheels, doors, eyes, tools, armour) need no skinning. Parent them to a bone and keep their place:

```python
def attach(part, rig, bone):
    world = part.matrix_world.copy()
    part.parent, part.parent_type, part.parent_bone = rig, "BONE", bone
    bpy.context.view_layer.update()
    part.matrix_world = world
```

**Soft bodies** start with automatic weights:

```python
bpy.ops.object.select_all(action="DESELECT")
mesh.select_set(True); rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
```

This can fail without raising: Blender warns "Bone Heat Weighting: failed to find solution for one or more bones" and leaves vertices without weight. Check `unweighted_verts` every time. Causes are doubled vertices, inner faces, many separate islands (normal for generated models) and very small models. In this order:

1. Clean the mesh and retry.
2. Skin a closed stand-in and copy its weights over:

```python
def skin_through_proxy(mesh, rig, voxel):
    proxy = mesh.copy()
    proxy.data = mesh.data.copy()
    mesh.users_collection[0].objects.link(proxy)
    proxy.vertex_groups.clear()
    proxy.modifiers.clear()
    bpy.ops.object.select_all(action="DESELECT")
    proxy.select_set(True)
    bpy.context.view_layer.objects.active = proxy
    proxy.data.remesh_voxel_size = voxel          # about 1/100 of the model's height
    bpy.ops.object.voxel_remesh()
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    mesh.vertex_groups.clear()
    for group in proxy.vertex_groups:
        mesh.vertex_groups.new(name=group.name)
    m = mesh.modifiers.new("weights", "DATA_TRANSFER")
    m.object = proxy
    m.use_vert_data = True
    m.data_types_verts = {"VGROUP_WEIGHTS"}
    m.vert_mapping = "POLYINTERP_NEAREST"
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.modifier_apply(modifier=m.name)
    data = proxy.data
    bpy.data.objects.remove(proxy)
    bpy.data.meshes.remove(data)
    mesh.parent = rig
    if not any(x.type == "ARMATURE" for x in mesh.modifiers):
        mesh.modifiers.new("Armature", "ARMATURE").object = rig
```

3. For simple bodies, compute weights from the distance to each bone and blend over a chosen width at the joint. This is repeatable, and you control how soft each joint is.

Then limit and normalize, with the mesh active in Object Mode:

```python
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
```

## Test the deformation

Bend every joint to the largest angle its animations use, save a copy and render a sheet; then reset with `for pb in rig.pose.bones: pb.matrix_basis.identity()`.

| What you see | Cause and cure |
| :-- | :-- |
| Joint collapses like a bent straw | Too few edge loops, or a blend that is too narrow. Three loops across the joint, wider blend |
| Belly or cheek follows an arm | Weights bled across a gap. Remove the group from those vertices, normalize |
| Single vertices or patches stay behind when the body moves | Vertices without weight |
| Limb twists into a wrapper | Twist sits in one joint. Spread it over two bones |
| Rigid detail (eye, tooth, buckle) bends | Give the whole island one bone at weight 1 |
