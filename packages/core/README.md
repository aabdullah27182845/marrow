# @marrowjs/core

Maths, skeletons, poses, forward kinematics and skinning matrices. No runtime dependencies.

```js
import {
  createSkeleton,
  createPose,
  computeWorld,
  computeSkinMatrices,
  quat,
} from '@marrowjs/core';

const skeleton = createSkeleton({
  names: ['hip', 'knee', 'ankle'],
  parents: [-1, 0, 1],
  bindTranslations: [0, 1, 0, 0, -0.45, 0, 0, -0.45, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
});

const pose = createPose(skeleton);
const world = new Float32Array(16 * skeleton.boneCount);
const skin = new Float32Array(16 * skeleton.boneCount);

quat.fromAxisAngle(pose.rotations.subarray(4, 8), [1, 0, 0], -0.6); // bend the knee backwards
computeWorld(skeleton, pose, world);
computeSkinMatrices(skeleton, world, skin);
```

## API

| Export                                        | Notes                                                            |
| --------------------------------------------- | ---------------------------------------------------------------- |
| `vec3`                                        | `create set copy add sub scale dot cross length normalize lerp`  |
| `quat`                                        | `create set copy multiply invert normalize slerp fromAxisAngle`  |
|                                               | `fromEuler toAxisAngle rotateVec3 fromUnitVectors`               |
| `mat4`                                        | `create identity multiply invert compose decompose`              |
| `createSkeleton(data)`                        | Validates `parents[i] < i` and precomputes inverse bind matrices |
| `createPose(skeleton)`                        | `{ translations, rotations, scales }`, copies of the bind pose   |
| `copyPose(src, dst)`, `resetToBind(sk, pose)` | Write in place and return the target                             |
| `computeWorld(skeleton, pose, out)`           | Forward kinematics into `Float32Array(16n)`. Allocation-free     |
| `computeSkinMatrices(skeleton, world, out)`   | `world * inverseBind` per bone. Allocation-free                  |

Conventions follow glTF: Y up, -Z forward, quaternions `[x, y, z, w]`, column-major matrices, metres and radians. Math functions take `out` first and return it. See [ADR 0004](../../docs/adr/0004-math-api-details.md) and [ADR 0005](../../docs/adr/0005-skeleton-details.md) for edge cases.

## Performance

`computeWorld` and `computeSkinMatrices` never allocate. `test/fk-alloc.test.js` checks this by running them hundreds of thousands of times under V8's `GCProfiler` and expecting zero garbage collections. Run `npm run bench` from the repository root to time them on 100 and 10,000 bones.

Full documentation: [docs/packages/core.md](https://github.com/aabdullah27182845/marrow/blob/main/docs/packages/core.md).
