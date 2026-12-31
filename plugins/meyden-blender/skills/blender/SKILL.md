---
name: blender
description: "Blender through Python: rig and skin a mesh, animate characters, animals and mechanical parts, clean up or reduce generated and scanned meshes, check a .blend for faults, export glTF. Use for any work in Blender or on a .blend file, through a Blender MCP server or the command line."
when_to_use: "The user asks to rig, skin, weight-paint, pose or animate a model, make a walk or idle cycle, fix feet that slide, a loop that jumps or a joint that collapses, reports 'Bone Heat Weighting failed', wants a Tripo, Meshy or scanned model cleaned up or made low-poly, or gets the error that Action has no fcurves. Loading or compressing a finished GLB in three.js belongs to meyden-three:assets."
---

# Blender

Code samples run on Blender 5.3. Look up an operator or property you are unsure of in the running Blender (`bl_rna.properties`, `get_rna_type()`) or in the MCP server's API docs: names change between versions.

Project rules win over this skill: read the project's instructions for triangle and bone limits, naming, scale and its own export command first.

## Read for the task

| The task | Read |
| :-- | :-- |
| Skeleton, weights, a joint that deforms badly, rigid parts on bones | [references/rigging.md](references/rigging.md) |
| Keyframes, cycles, walk and idle, several actions in one file | [references/animation.md](references/animation.md) |
| A generated, scanned or too dense mesh; UVs; baking detail | [references/mesh-cleanup.md](references/mesh-cleanup.md) |

## The open scene belongs to the user

- Inspect objects, mode and file path before the first change. Work on a copy of a mesh you are about to reduce, remesh or skin again, and delete only what you created.
- Save over the user's file when they asked for the change in that file. To check unsaved work, write a copy, which leaves the open file and its path as they are:
  `bpy.ops.wm.save_as_mainfile(filepath=copy_path, copy=True)`
- Return to Object Mode at the end of each step, also after an error (`try/finally`); the next step's operators depend on it.
- `bpy.data` and `bmesh` work without context. An operator that needs a viewport takes `bpy.context.temp_override(area=…, region=…)`.

## Check every model

Both scripts run in a separate background Blender on a saved file and never save it, so they are safe while the user works. On macOS Blender is `/Applications/Blender.app/Contents/MacOS/Blender` when `blender` is not on the PATH.

**Numbers:** topology, skinning and loop faults as JSON.

```bash
blender -b model.blend --python-exit-code 1 --python "${CLAUDE_SKILL_DIR}/scripts/check_model.py" -- --objects body --gait walk --feet foot_l,foot_r
```

All options are optional. `--gait` and `--feet` go together and measure whether planted feet slide.

| Field | Good value |
| :-- | :-- |
| `unweighted_verts`, `groups_without_bone` | 0, empty |
| `verts_over_influence_limit` | 0; game engines read 4 bones per vertex |
| `deform_bones_moving_nothing` | Only root and control bones; turn off their `use_deform` |
| `scale_applied` | true |
| `seam_gap_m` | About 0 for a loop; one-shot actions may differ |
| `gait`: `speed_min`, `speed_max` | Equal, the same for every foot, and the speed the game moves the character at |
| `non_manifold_edges`, `zero_area_faces`, `loose_verts` | 0; `boundary_edges` are open borders and can be intended |

**Pictures:** one contact sheet to look at.

```bash
blender -b model.blend --python-exit-code 1 --python "${CLAUDE_SKILL_DIR}/scripts/sheet.py" -- --out sheet.png --objects body --views front,right,three_quarter
blender -b model.blend --python-exit-code 1 --python "${CLAUDE_SKILL_DIR}/scripts/sheet.py" -- --out walk.png --objects body --action walk --frames 8
```

Views: `front`, `back`, `left`, `right`, `top`, `three_quarter`, for a model facing -Y. `--shading scene` renders with the scene's own engine, lights and materials (black when the scene has no light); the default is a fast neutral shading. Name the object to leave out ground planes and props.

Numbers miss collapsed elbows and intersecting parts; pictures miss a stray vertex and a slow slide. Use both.

## Export glTF

Use the project's export script when it has one. Otherwise:

```python
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                          export_yup=True, export_animation_mode="ACTIONS")
```

- Select the armature together with its meshes. `ACTIONS` writes each action that fits the armature as its own clip, named after the action.
- `export_apply` applies modifiers except the armature, and drops shape keys; leave it off for a mesh that has them.
- Principled BSDF inputs with image textures survive; bake procedural materials first.

**Done when** `check_model.py` shows no fault you cannot explain, you have looked at a sheet of every changed model and every changed action, and the user knows which file holds the result.
