#!/usr/bin/env python3
"""Report mesh, skinning and animation faults of a saved .blend file. Saves nothing.

blender -b file.blend --python-exit-code 1 --python check_model.py -- [--objects A,B] [--max-influences 4]
    [--gait ACTION --feet foot_l,foot_r [--ground 0.005]]

Prints one JSON object between the lines CHECK_BEGIN and CHECK_END.
"""

import argparse
import json
import sys

import bmesh
import bpy
from mathutils import Vector

DEFORM_EPSILON = 1e-4


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="check_model.py")
    p.add_argument("--objects", default="", help="comma-separated object names; default: every mesh in the scene")
    p.add_argument("--max-influences", type=int, default=4)
    p.add_argument("--gait", default="", help="action whose planted feet are measured")
    p.add_argument("--feet", default="", help="comma-separated foot bone names")
    p.add_argument("--ground", type=float, default=0.005, help="metres above its lowest point at which a foot counts as planted")
    args = p.parse_args(argv)
    if bool(args.gait) != bool(args.feet):
        p.error("--gait and --feet belong together")
    return args


def armature_of(obj):
    for m in obj.modifiers:
        if m.type == "ARMATURE" and m.object:
            return m.object
    return None


def mesh_report(obj, depsgraph):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    report = {
        "faces": len(bm.faces),
        "ngons": sum(len(f.verts) > 4 for f in bm.faces),
        "boundary_edges": sum(e.is_boundary for e in bm.edges),
        "non_manifold_edges": sum(len(e.link_faces) > 2 for e in bm.edges),
        "loose_verts": sum(not v.link_faces for v in bm.verts),
        "zero_area_faces": sum(f.calc_area() < 1e-12 for f in bm.faces),
    }
    bm.free()
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    report["triangles_with_modifiers"] = len(mesh.loop_triangles)
    evaluated.to_mesh_clear()
    report["scale_applied"] = all(abs(s - 1) < 1e-4 for s in obj.scale)
    return report


def skin_report(obj, arm, limit):
    deform = {b.name for b in arm.data.bones if b.use_deform}
    names = {g.index: g.name for g in obj.vertex_groups}
    counts = []
    for v in obj.data.vertices:
        counts.append(sum(1 for g in v.groups if g.weight > DEFORM_EPSILON and names.get(g.group) in deform))
    used = {names[g.group] for v in obj.data.vertices for g in v.groups if g.weight > DEFORM_EPSILON and g.group in names}
    return {
        "armature": arm.name,
        "unweighted_verts": counts.count(0),
        "verts_over_influence_limit": sum(c > limit for c in counts),
        "groups_without_bone": sorted(set(names.values()) - {b.name for b in arm.data.bones}),
        "_used": used & deform,
    }


def activate(arm, action):
    data = arm.animation_data or arm.animation_data_create()
    for track in data.nla_tracks:
        track.mute = True
    data.action = action
    if hasattr(data, "action_slot") and data.action_slot is None and data.action_suitable_slots:
        data.action_slot = data.action_suitable_slots[0]
    return not hasattr(data, "action_slot") or data.action_slot is not None


def pose_at(arm, frame):
    bpy.context.scene.frame_set(int(frame), subframe=frame - int(frame))
    return {b.name: b.matrix.copy() for b in arm.pose.bones}


def seam(arm, action):
    """Largest distance a bone head or tail jumps between the first and the last key."""
    start, end = action.frame_range
    a, b = pose_at(arm, start), pose_at(arm, end)
    worst, bone = 0.0, ""
    for pb in arm.pose.bones:
        tail = Vector((0, pb.bone.length, 0))
        d = max((a[pb.name].translation - b[pb.name].translation).length,
                ((a[pb.name] @ tail) - (b[pb.name] @ tail)).length)
        if d > worst:
            worst, bone = d, pb.name
    return {"frames": [round(start, 2), round(end, 2)], "seam_gap_m": round(worst, 5), "seam_bone": bone}


def gait(arm, action, feet, ground):
    """Speed of each planted foot. In an in-place cycle it equals the walking speed on every planted frame."""
    fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
    start, end = (int(round(f)) for f in action.frame_range)
    result = {}
    for foot in feet:
        if foot not in arm.pose.bones:
            sys.exit(f"No bone called {foot!r} in {arm.name}")
        path = []
        for f in range(start, end + 1):
            bpy.context.scene.frame_set(f)
            path.append(arm.matrix_world @ arm.pose.bones[foot].head)
        low = min(p.z for p in path)
        speeds = [((b - a).to_2d().length) * fps for a, b in zip(path, path[1:]) if max(a.z, b.z) <= low + ground]
        result[foot] = {
            "planted_steps": len(speeds),
            "speed_min": round(min(speeds), 4) if speeds else None,
            "speed_max": round(max(speeds), 4) if speeds else None,
        }
    return result


def main():
    args = parse()
    if bpy.context.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    scene = bpy.context.scene
    wanted = [n for n in args.objects.split(",") if n]
    missing = [n for n in wanted if n not in scene.objects]
    if missing:
        sys.exit(f"Not in the scene: {', '.join(missing)}")
    meshes = [o for o in scene.objects if o.type == "MESH" and (not wanted or o.name in wanted)]
    depsgraph = bpy.context.evaluated_depsgraph_get()
    report = {"blender": bpy.app.version_string, "meshes": {}, "armatures": {}}
    used = {}
    for obj in meshes:
        entry = mesh_report(obj, depsgraph)
        arm = armature_of(obj)
        if arm:
            entry["skin"] = skin_report(obj, arm, args.max_influences)
            used.setdefault(arm.name, set()).update(entry["skin"].pop("_used"))
        report["meshes"][obj.name] = entry
    for name, bones in used.items():
        arm = bpy.data.objects[name]
        children = {o.parent_bone for o in scene.objects if o.parent == arm and o.parent_type == "BONE"}
        entry = {
            "bones": len(arm.data.bones),
            "deform_bones_moving_nothing": sorted({b.name for b in arm.data.bones if b.use_deform} - bones - children),
            "actions": {},
        }
        pose_names = {b.name for b in arm.data.bones}
        for action in bpy.data.actions:
            if not activate(arm, action):
                continue
            entry["actions"][action.name] = seam(arm, action)
            if action.name == args.gait:
                feet = [f for f in args.feet.split(",") if f]
                if set(feet) & pose_names:
                    entry["gait"] = gait(arm, action, feet, args.ground)
        report["armatures"][name] = entry
    if args.gait and not any("gait" in a for a in report["armatures"].values()):
        sys.exit(f"Action {args.gait!r} with feet {args.feet!r} fits no armature in this file")
    print("CHECK_BEGIN")
    print(json.dumps(report, indent=1))
    print("CHECK_END")


main()
