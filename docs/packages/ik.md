# @marrowjs/ik

Inverse kinematics: an analytic two-bone solver for limbs, CCD and FABRIK for chains, and look-at for heads and eyes, with hinge, ball and twist constraints. Depends only on `@marrowjs/core`.

```sh
npm install @marrowjs/ik
```

## How solvers fit in a frame

IK adjusts a pose after something else has produced it, usually a clip or a blend:

```js
import { computeWorld, createPose, resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { solveTwoBone, solveLookAt } from '@marrowjs/ik';

const pose = createPose(skeleton);
const leg = {
  root: skeleton.indexOf('thigh.L'),
  mid: skeleton.indexOf('shin.L'),
  tip: skeleton.indexOf('foot.L'),
  target: new Float64Array(3), // world-space foot position, updated every frame
  pole: [0, 0.5, 1], // the knee points toward this
};
const look = { bone: skeleton.indexOf('head'), target: camera, maxAngle: 1.2, weight: 0.8 };

function frame(time) {
  resetToBind(skeleton, pose);
  sampleClip(walk, skeleton, time, pose);
  leg.target.set(groundContactPoint);
  solveTwoBone(skeleton, pose, leg);
  solveLookAt(skeleton, pose, look);
  computeWorld(skeleton, pose, world);
}
```

Every solver changes `pose` in place, allocates nothing, and returns whether it reached the target. Build the options objects once and update their `target` arrays each frame.

## Solvers

| Export                                            | Options                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| `solveTwoBone(skeleton, pose, options, scratch?)` | `{ root, mid, tip, target, pole?, weight?, tolerance? }`            |
| `solveCCD(skeleton, pose, options, scratch?)`     | `{ chain, target, iterations?, tolerance?, constraints?, weight? }` |
| `solveFABRIK(skeleton, pose, options, scratch?)`  | Same as `solveCCD`                                                  |
| `solveLookAt(skeleton, pose, options, scratch?)`  | `{ bone, target, forward?, up?, maxAngle?, weight?, tolerance? }`   |

- `target` and `pole` are world-space `[x, y, z]` in the skeleton's root space.
- **Two-bone** bends the middle joint about its current bend axis, aims the limb at the target, then swings it so the middle joint points toward `pole`. Targets out of reach straighten the limb toward them; targets too close fold it fully.
- **CCD** rotates each joint in turn, from the tip back to the root, to point the end effector at the target. It handles constraints naturally but tends to curl the joints nearest the tip.
- **FABRIK** moves joint positions forward and backward along the chain, then converts them back to rotations. It usually converges in fewer iterations and spreads bending more evenly.
- **Look-at** turns one bone so its `forward` axis (default +Z, in the bone's own frame) points at the target, then rolls it so its `up` axis (default +Y) is as close to world up as possible. `maxAngle` limits the turn away from the incoming pose.
- `chain` lists bone indices from root to tip. Each must descend from the previous one; bones in between are carried along. The last bone is the end effector.
- Defaults: `iterations` 10, `tolerance` 1e-3 (world units, or radians for look-at), `weight` 1. `weight` blends from the incoming pose to the solved one.

## Constraints

| Export                                  | Notes                                                                  |
| --------------------------------------- | ---------------------------------------------------------------------- |
| `hingeConstraint({ axis, min?, max? })` | Rotation only about `axis`, within `[min, max]` radians                |
| `ballConstraint({ maxAngle, axis? })`   | `axis` (default +Y) swings at most `maxAngle` from bind. Twist is free |
| `twistConstraint({ axis?, min, max })`  | Twist about `axis` (default +Y) within `[min, max]`. Swing is free     |

`constraints` has one entry per chain bone: a constraint, an array of constraints applied in order, or `null`. Limits restrict the rotation a bone has made away from its bind rotation, measured in the bone's own bind frame: with `local = bind * r`, the constraint limits `r`. The default +Y axis matches the glTF and Blender convention of bones pointing along +Y. CCD and FABRIK apply constraints as they solve; two-bone and look-at take none.

```js
solveFABRIK(skeleton, pose, {
  chain: [shoulder, elbow, wrist],
  target,
  constraints: [
    ballConstraint({ maxAngle: 1.4 }),
    hingeConstraint({ axis: [1, 0, 0], min: 0, max: 2.6 }),
    null,
  ],
});
```

## Scratch memory

`createIKScratch(skeleton)` returns working memory for the solvers. Without it, each skeleton gets one shared scratch, which is fine unless you solve the same skeleton from two places at once (for example, interleaving two solves step by step). Solvers validate their options on every call, because there is no factory to do it once ([ADR 0009](../adr/0009-ik-solvers.md)).

## Performance

On an i7-1165G7 with Node 24: two-bone about 3 µs, look-at about 2 µs, FABRIK about 6 µs on a 3-bone chain and 47 µs on a 20-bone chain (10 iterations), CCD about 8 µs and 235 µs on the same chains. A CCD sweep costs time proportional to the chain length squared; see [docs/ideas.md](../ideas.md). Full numbers are in [benchmarks](../benchmarks.md).
