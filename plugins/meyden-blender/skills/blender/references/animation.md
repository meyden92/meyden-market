# Animation

## Actions and F-curves

Since Blender 4.4 an action has slots, and 5.0 removed `Action.fcurves`. `keyframe_insert` works as before; reach the curves through the slot:

```python
from bpy_extras import anim_utils

def fcurves(obj):
    data = obj.animation_data
    if not data or not data.action or not data.action_slot:
        return []
    bag = anim_utils.action_get_channelbag_for_slot(data.action, data.action_slot)
    return list(bag.fcurves) if bag else []
```

Assigning `data.action` can leave `action_slot` empty, and then nothing moves. Set `data.action_slot = data.action_suitable_slots[0]` in that case.

One action per clip, named as the game expects it. Set `action.use_fake_user = True`, otherwise an action that is not assigned is lost on saving. Set `scene.render.fps` before keying: clip lengths in seconds depend on it.

## Pose in directions you can reason about

Bone rotations are relative to the bone's rest orientation, so "x" means something else on each bone. Give rotation and offset along the model's own axes and convert:

```python
import math
from mathutils import Euler, Quaternion, Vector

def pose(rig, bone, frame, degrees=(0, 0, 0), offset=(0, 0, 0)):
    pb = rig.pose.bones[bone]
    rest = pb.bone.matrix_local.to_quaternion()
    turn = Euler([math.radians(d) for d in degrees]).to_quaternion()
    pb.rotation_mode = "QUATERNION"
    q = rest.inverted() @ turn @ rest
    if pb.rotation_quaternion.dot(q) < 0:
        q.negate()                       # the short way round, otherwise the bone flips between keys
    pb.rotation_quaternion = q
    pb.location = rest.inverted() @ Vector(offset)
    pb.keyframe_insert("rotation_quaternion", frame=frame, group=bone)
    pb.keyframe_insert("location", frame=frame, group=bone)
```

Offsets and turns are still inside the parent's motion: a foot parented to a moving body moves with it. Parent feet to the root bone for in-place cycles.

## Cycles

Write a cycle as a function of phase `t` from 0 to 1 and key every frame, with `t = (frame % length) / length`. Built from sine waves of whole-number frequency it closes by itself. Key frame `length` with the values of frame 0; the clip then lasts exactly `length / fps` seconds.

**Walk in place.** The planted foot moves backwards at constant speed, or it slides:

- Contact share `s` of the cycle (about 0.6 walking, below 0.5 running), feet half a cycle apart. While planted the foot goes linearly from `-step/2` to `+step/2` along Y (the model faces -Y), at height 0.
- In the air it returns on a curve whose slope matches the ground speed at both ends; otherwise it jerks at contact.
- Walking speed for the game is `step / (s * length / fps)`. Pass it on to the code that moves the character; `check_model.py --gait` measures it.
- The body is lowest shortly after contact and highest as the legs pass, twice per cycle, and leans over the planted foot once per cycle.

**Idle** needs several slow layers with different whole-number frequencies: breathing, a glance, a blink, a shift of weight. One sine on everything looks like a pump.

## Make it alive

- Follow-through: ears, tail, hands and back repeat the body's motion 0.05 to 0.15 of a cycle later and smaller at the base than at the tip.
- One-shot actions: a small move the other way first, the action fast, overshoot, then settle. Return to the idle pose at the end so that clips blend.
- Volume: when a soft body stretches along one axis, shrink the other two by about half as much.
- Put the moment that triggers something in the game (hit, seed leaves hand) on a known frame and tell the user which.

## Check

Run `check_model.py` for seam and gait, then `sheet.py --action` with 8 or more frames from the side, and from the front for anything that sways. Look for popping, parts that intersect, and feet above or below the ground.
