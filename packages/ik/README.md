# @marrowjs/ik

Inverse kinematics: two-bone, CCD, FABRIK and look-at solvers, with hinge, ball and twist constraints. Depends only on `@marrowjs/core`.

```js
import { createPose } from '@marrowjs/core';
import { solveTwoBone, solveFABRIK, solveLookAt, hingeConstraint } from '@marrowjs/ik';

const pose = createPose(skeleton);

function frame() {
  // ...sample a clip into `pose`, then adjust it:
  solveTwoBone(skeleton, pose, { root: hip, mid: knee, tip: ankle, target: foot, pole: kneeHint });
  solveFABRIK(skeleton, pose, {
    chain: [tail0, tail1, tail2, tail3, tail4],
    target: bait,
    constraints: [null, hingeConstraint({ axis: [1, 0, 0], min: -1, max: 1 }), null, null, null],
  });
  solveLookAt(skeleton, pose, { bone: head, target: camera, maxAngle: 1.2, weight: 0.8 });
}
```

Solvers modify `pose` in place, allocate nothing, and return whether the target was reached.

## API

| Export                                            | Notes                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| `solveTwoBone(skeleton, pose, options, scratch?)` | Analytic. `{ root, mid, tip, target, pole?, weight?, tolerance? }`     |
| `solveCCD(skeleton, pose, options, scratch?)`     | `{ chain, target, iterations?, tolerance?, constraints?, weight? }`    |
| `solveFABRIK(skeleton, pose, options, scratch?)`  | Same options as `solveCCD`                                             |
| `solveLookAt(skeleton, pose, options, scratch?)`  | `{ bone, target, forward?, up?, maxAngle?, weight?, tolerance? }`      |
| `hingeConstraint({ axis, min?, max? })`           | Rotation only about `axis`, within `[min, max]` radians                |
| `ballConstraint({ maxAngle, axis? })`             | `axis` (default +Y) swings at most `maxAngle` from bind; twist is free |
| `twistConstraint({ axis?, min, max })`            | Twist about `axis` (default +Y) within `[min, max]`; swing is free     |
| `createIKScratch(skeleton)`                       | Optional working memory. Without it, solvers share one per skeleton    |

- `target` and `pole` are world-space `[x, y, z]`. Defaults: `iterations` 10, `tolerance` 1e-3 (radians for look-at), `weight` 1.
- `chain` lists bone indices from root to tip. Each must descend from the previous one, and bones in between are carried along. The tip is the end effector.
- `constraints` has one entry per chain bone: a constraint, an array of them applied in order, or `null`. Limits are relative to the bone's bind rotation.
- Look-at aims `forward` (default +Z) at the target and rolls `up` (default +Y) toward world +Y.
- `weight` blends from the incoming pose. At 0 the pose is untouched.

See [ADR 0009](../../docs/adr/0009-ik-solvers.md) for the details and the trade-offs.

Full documentation: [docs/packages/ik.md](https://github.com/aabdullah27182845/marrow/blob/main/docs/packages/ik.md).
