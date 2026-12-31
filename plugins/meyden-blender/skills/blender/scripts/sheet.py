#!/usr/bin/env python3
"""Render a saved .blend file as one contact sheet, from several angles or over an action. Saves only the PNG.

blender -b file.blend --python-exit-code 1 --python sheet.py -- --out sheet.png [--objects A,B]
    [--views front,right,back,three_quarter] [--shading solid|scene] [--size 400]
    [--action NAME --frames 8]

Without --action: one tile per view. With --action: one row per view, frames running left to right.
The model faces -Y (Blender's front). Frame numbers and view names are printed in tile order.
"""

import argparse
import math
import os
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

VIEWS = {
    "front": (0, -1, 0.12), "back": (0, 1, 0.12), "left": (1, 0, 0.12), "right": (-1, 0, 0.12),
    "top": (0, -0.001, 1), "three_quarter": (-0.8, -1, 0.55),
}


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="sheet.py")
    p.add_argument("--out", required=True)
    p.add_argument("--objects", default="", help="comma-separated; children are included; default: every visible mesh")
    p.add_argument("--views", default="")
    p.add_argument("--shading", choices=("solid", "scene"), default="solid")
    p.add_argument("--size", type=int, default=400)
    p.add_argument("--action", default="")
    p.add_argument("--frames", type=int, default=8)
    args = p.parse_args(argv)
    args.views = [v for v in (args.views or ("right" if args.action else "front,right,back,three_quarter")).split(",") if v]
    unknown = [v for v in args.views if v not in VIEWS]
    if unknown:
        p.error(f"unknown view {', '.join(unknown)}; choose from {', '.join(VIEWS)}")
    return args


def pick(names):
    scene = bpy.context.scene
    if not names:
        return [o for o in scene.objects if o.type == "MESH" and o.visible_get()]
    missing = [n for n in names if n not in scene.objects]
    if missing:
        sys.exit(f"Not in the scene: {', '.join(missing)}")
    roots = [scene.objects[n] for n in names]
    return [o for r in roots for o in [r, *r.children_recursive] if o.type == "MESH"]


def play(name, objects):
    action = bpy.data.actions.get(name)
    if action is None:
        sys.exit(f"No action {name!r}. Available: {', '.join(a.name for a in bpy.data.actions)}")
    owners = {m.object for o in objects for m in o.modifiers if m.type == "ARMATURE" and m.object}
    owners |= {o.parent for o in objects if o.parent and o.parent.type == "ARMATURE"}
    for owner in owners or set(objects):
        data = owner.animation_data or owner.animation_data_create()
        for track in data.nla_tracks:
            track.mute = True
        data.action = action
        if hasattr(data, "action_slot") and data.action_slot is None and data.action_suitable_slots:
            data.action_slot = data.action_suitable_slots[0]
    return action


def corners(objects):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    return [o.matrix_world @ Vector(c) for o in (x.evaluated_get(depsgraph) for x in objects) for c in o.bound_box]


def main():
    args = parse()
    scene = bpy.context.scene
    objects = pick([n for n in args.objects.split(",") if n])
    if not objects:
        sys.exit("No visible mesh to render")
    shown = set(objects)
    for o in scene.objects:
        if o.type not in {"LIGHT", "CAMERA"}:
            o.hide_render = o not in shown
    for o in shown:
        o.hide_render = False

    if args.action:
        start, end = play(args.action, objects).frame_range
        n = max(2, args.frames)
        frames = [round(start + (end - start) * i / (n - 1)) for i in range(n)]
    else:
        frames = [scene.frame_current]
    points = []
    for f in frames:
        scene.frame_set(f)
        points += corners(objects)
    low = Vector(min(p[i] for p in points) for i in range(3))
    high = Vector(max(p[i] for p in points) for i in range(3))
    centre, radius = (low + high) / 2, max((high - low).length / 2, 1e-4)

    camera = bpy.data.objects.new("sheet_camera", bpy.data.cameras.new("sheet_camera"))
    scene.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    camera.data.clip_start, camera.data.clip_end = radius * 0.01, radius * 10
    scene.camera = camera
    render = scene.render
    render.resolution_x = render.resolution_y = args.size
    render.resolution_percentage = 100
    render.use_compositing = render.use_sequencer = False
    render.film_transparent = False
    render.image_settings.file_format = "PNG"
    if args.shading == "solid":
        render.engine = "BLENDER_WORKBENCH"
        shading = scene.display.shading
        shading.light, shading.color_type = "STUDIO", "MATERIAL"
        shading.show_cavity = True

    tiles = []
    with tempfile.TemporaryDirectory() as folder:
        for view in args.views:
            direction = Vector(VIEWS[view]).normalized()
            camera.location = centre + direction * radius * 4
            camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
            inverse = camera.rotation_euler.to_matrix().inverted()
            seen = [inverse @ (p - centre) for p in points]
            camera.data.ortho_scale = 2.1 * max(max(abs(p.x), abs(p.y)) for p in seen)
            row = []
            for f in frames:
                scene.frame_set(f)
                render.filepath = os.path.join(folder, f"{view}_{f}.png")
                bpy.ops.render.render(write_still=True)
                image = bpy.data.images.load(render.filepath)
                pixels = np.empty(args.size * args.size * 4, dtype=np.float32)
                image.pixels.foreach_get(pixels)
                row.append(pixels.reshape(args.size, args.size, 4))
                bpy.data.images.remove(image)
            tiles.append(row)

    if args.action:
        grid = tiles
    else:
        flat = [r[0] for r in tiles]
        columns = math.ceil(math.sqrt(len(flat)))
        flat += [np.ones_like(flat[0])] * (-len(flat) % columns)
        grid = [flat[i:i + columns] for i in range(0, len(flat), columns)]
    # Blender stores rows bottom-up, so the first row of the sheet goes in last.
    sheet = np.concatenate([np.concatenate(r, axis=1) for r in reversed(grid)], axis=0)
    height, width = sheet.shape[:2]
    out = bpy.data.images.new("sheet", width, height, alpha=True)
    out.pixels.foreach_set(sheet.ravel())
    out.filepath_raw = os.path.abspath(args.out)
    out.file_format = "PNG"
    out.save()
    print(f"SHEET {out.filepath_raw} {width}x{height} views={','.join(args.views)} frames={','.join(map(str, frames))}")


main()
