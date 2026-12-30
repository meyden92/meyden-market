---
name: motion
description: "Movement in three.js: animation clips, skeletons, morph targets, walking and jumping characters, follow cameras, physics with Rapier, collisions. Use when something should move, walk, fall, collide or be pushed, or when a character slides, jitters, looks stiff or gets stuck."
---

# Animation, characters, physics

Checked against three.js r188.

| The task | Read |
| :-- | :-- |
| Play, blend or build clips; bones; morph targets; procedural motion | [references/animation.md](references/animation.md) |
| Rigid bodies, stacking, joints, triggers, a Rapier character controller | [references/physics.md](references/physics.md) |
| A walking character: foot contact, gait, stiffness, collision with a static world, follow camera | [references/character-control.md](references/character-control.md) |

Choose by what must react. Many bodies that push each other need Rapier. One character in a static world needs a capsule against a BVH and no physics engine.

## Rules that hold for all motion

- **Scale by delta time.** `mixer.update(delta)`, and `position += speed * delta`; a fixed step per frame runs at a different speed on every display.
- **Step springs and physics at a fixed small interval** with an accumulator. Stepped by frame time they diverge when the frame rate drops, so test at 10 to 17 fps as well.
- **Bone edits come after `mixer.update()`**, which overwrites every pose set before it.
- **In a simulation the body is the truth.** Move the body, not the mesh.
- **Watch the motion, not a still.** Capture frames across the movement and look for sliding feet, pops and restarts.
