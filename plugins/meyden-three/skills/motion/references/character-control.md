# A character that walks

From one game with a cat seen from behind at 30 cm height. *Reported* marks findings of another project (Green Earth), not reproduced here.

## Feet

Sliding feet were noticed more than any other fault.

- **Pin the foot, let the body follow.** While a foot is on the ground its world position does not change; the leg is solved by IK.
- **Stride length and gait come from measurements** or historic motion photographs. Put the reference beside your frames, one by one. AI video serves as a motion reference only; take the speed from the path of the planted foot.
- **Gait from speed, without keyframes** (*reported*): a foot lifts only when it is too far from its rest position and its neighbours stand. It lands ahead by speed × swing time. Swing time stays constant and stance shortens: `duty = clamp(stride / (stride + speed * swing), 0.5, 0.92)`, phase offset between legs `1 - duty`. One gait turns into the next without a switch.
- **Two bones per leg by the law of cosines**, with the reach clamped to the leg's length, so the angle is never NaN. Keep the knee's side from the last frame, or it flips.
- Test it: a planted foot moves by zero.

## Stiffness and jitter

- "Looks stiff" was a joint turning by up to 90° in a single frame. Log joint angles per frame and look for jumps.
- Blend poses toward a target. Added layers pushed the head into the ground.
- Run springs at a fixed small step, or solve the critically damped spring exactly for each frame time. Stepped by frame time they diverged below 20 fps; test at 10 to 17 fps.
- Crouch for 0.11 s before a jump. Corrective shapes help at hips and flanks.
- Idle: sway the torso and solve the legs again. Feet stay, the character lives.

## Collision without a physics engine

A capsule against a BVH of the static world:

```javascript
import { MeshBVH } from "three-mesh-bvh";

geometry.boundsTree = new MeshBVH(geometry, { indirect: true }); // keeps index order and material groups intact
```

Per fixed step: move the capsule, query the BVH for triangles near it, push it out along the shortest vector, and treat a mostly vertical push as ground. Steps up to 24 cm were climbed and edges up to 1.7 m jumped onto; set both to the character's size.

- Keep colliders only within about 60 m and register them with their world cell.
- After a teleport, wait until all cells around the target are ready.
- The height function and the drawn terrain must split each quad along the same diagonal, or the character floats.
- Test without a picture: an obstacle course, and a random walk that reports the places where it got stuck.

**Things to knock over:** they stay instances until touched, then become a body of their own. 26 bodies and 48 fragments at once were enough. Include their shaders in the warm-up.

A Rapier character controller is in [physics.md](physics.md); take it when bodies push each other.

## Follow camera

- Judge the character from behind in the real scene. The player sees nothing else.
- A spring arm with a line-of-sight test along its length. The ground lifts the camera fast and lets it sink slowly (*reported*).
- Compute the pose from the start of a gesture instead of adding up deltas, so it does not depend on the frame rate.
- Fade foliage between camera and character with a mask and keep its shadow through `maskShadowNode`.
- Small ground shadows under the paws come from spheres on the bones, not from screen space.
