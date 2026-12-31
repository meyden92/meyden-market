# meyden-blender

Helps Claude rig, animate, clean up, check and export models in Blender, in any project.

## Install

```bash
/plugin install meyden-blender@meyden
```

You need Blender. The code samples and both scripts were tested on 5.3.1. A Blender MCP server lets Claude work in the open scene; without one Claude runs Blender from the command line.

## What it provides

One skill, `blender`, which Claude loads for work in Blender or on `.blend` files. You can also start it with `/meyden-blender:blender`.

| Part | Covers |
| :-- | :-- |
| `references/rigging.md` | Skeletons, automatic weights and what to do when they fail, testing joints |
| `references/animation.md` | Actions and slots, walk and idle cycles, follow-through |
| `references/mesh-cleanup.md` | Cleaning and reducing generated or scanned meshes, UVs, baking |
| `scripts/check_model.py` | Topology, weights, loop seams and sliding feet, as JSON |
| `scripts/sheet.py` | Several angles, or an action over time, in one picture |

The scripts open a saved file in a separate background Blender and never save it. They use only what ships with Blender.
