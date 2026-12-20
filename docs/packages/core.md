# @marrowjs/core

Maths, skeletons, poses, forward kinematics and skinning matrices. Every other Marrow package builds on these types. No runtime dependencies.

```sh
npm install @marrowjs/core
```

## Concepts

A **skeleton** is the immutable description of a rig: bone names, parent indices, the bind pose (each bone's rest transform relative to its parent) and inverse bind matrices. Bones are sorted so that `parents[i] < i`, which lets one forward pass over the arrays compute every world matrix.

A **pose** is the mutable per-frame state: a local translation, rotation and scale per bone, stored as three flat typed arrays. Clips, blending, IK and retargeting all read and write poses.

```js
pose.translations; // Float32Array(3n): x, y, z per bone
pose.rotations; // Float32Array(4n): x, y, z, w per bone (unit quaternions)
pose.scales; // Float32Array(3n)
```

**World matrices** are what forward kinematics produces: each bone's transform relative to the skeleton's root space, as column-major 4×4 matrices packed into one `Float32Array(16n)`. **Skinning matrices** are world matrices times inverse bind matrices, ready to upload to a GPU skinning shader.

## Example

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

function frame(t) {
  quat.fromAxisAngle(pose.rotations.subarray(4, 8), [1, 0, 0], -0.6 * Math.sin(t)); // the knee
  computeWorld(skeleton, pose, world);
  computeSkinMatrices(skeleton, world, skin);
}
```

The ankle's world position is `world[2 * 16 + 12]`, `world[2 * 16 + 13]` and `world[2 * 16 + 14]`.

## Skeletons and poses

| Export                        | Notes                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `createSkeleton(data)`        | Validates the input and returns a frozen skeleton. Throws a clear `Error` on bad input |
| `createPose(skeleton)`        | A new pose holding a copy of the bind pose                                             |
| `copyPose(src, dst)`          | Copies every bone transform. Both poses need the same bone count. Returns `dst`        |
| `resetToBind(skeleton, pose)` | Writes the bind pose into `pose` and returns it                                        |

`data` for `createSkeleton`:

| Field              | Notes                                                                              |
| ------------------ | ---------------------------------------------------------------------------------- |
| `names`            | Unique strings, one per bone                                                       |
| `parents`          | Parent index per bone, `-1` for roots. Must satisfy `parents[i] < i`               |
| `bindTranslations` | `3n` numbers                                                                       |
| `bindRotations`    | `4n` numbers, `[x, y, z, w]` per bone                                              |
| `bindScales`       | Optional, `3n` numbers. Defaults to ones                                           |
| `inverseBind`      | Optional, `16n` numbers. Defaults to the inverse of the bind pose's world matrices |

The skeleton has `boneCount`, `names`, `parents` (`Int16Array`), `bindTranslations`, `bindRotations`, `bindScales`, `inverseBind` and `indexOf(name)`, which returns `-1` for unknown names. Up to 32,767 bones are supported. glTF skins supply their own inverse bind matrices, which may differ from the bind pose; `@marrowjs/gltf` passes them through.

## Forward kinematics

| Export                                      | Notes                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------- |
| `computeWorld(skeleton, pose, out)`         | Writes `16n` numbers of world matrices into `out` and returns it      |
| `computeSkinMatrices(skeleton, world, out)` | Writes `world[i] * inverseBind[i]` per bone into `out` and returns it |

Both allocate nothing. Each world matrix is `parentWorld * T * R * S`. Root bones are relative to whatever space the skeleton lives in, so multiply by your model matrix if the character moves. In the bind pose every skinning matrix is the identity.

## Maths

Small gl-matrix-style modules. Every function that produces a value takes `out` first and returns it, and works on `Float32Array`s or plain arrays.

| Module | Functions                                                                                                        |
| ------ | ---------------------------------------------------------------------------------------------------------------- |
| `vec3` | `create set copy add sub scale dot cross length normalize lerp`                                                  |
| `quat` | `create set copy multiply invert normalize slerp rotateVec3 fromAxisAngle fromEuler toAxisAngle fromUnitVectors` |
| `mat4` | `create identity multiply invert compose decompose`                                                              |

Details worth knowing:

- `quat.multiply(out, a, b)` applies `b` first, then `a`. So does `mat4.multiply`.
- `quat.slerp` takes the shortest path and falls back to a normalised lerp for nearly equal inputs.
- `quat.fromEuler(out, x, y, z, order = 'XYZ')` takes radians and any of the six axis orders.
- `quat.toAxisAngle(outAxis, q)` returns the angle; near the identity the axis is `[1, 0, 0]`.
- `quat.fromUnitVectors(out, from, to)` handles opposite vectors by turning half a circle about a perpendicular axis.
- `mat4.invert` returns `null` for a singular matrix and leaves `out` untouched.
- `mat4.compose(out, t, q, s)` builds `T * R * S`. `mat4.decompose(outT, outQ, outS, m)` reverses it for matrices without shear.
- `vec3.normalize` leaves a zero vector at zero, and `quat.normalize` turns a zero quaternion into the identity.
- `create()` functions allocate. Call them once, outside the frame loop.

## Conventions

Marrow follows glTF: right-handed, Y up, -Z forward, quaternions `[x, y, z, w]`, column-major matrices, metres and radians. [ADR 0004](../adr/0004-math-api-details.md) and [ADR 0005](../adr/0005-skeleton-details.md) record edge cases.

## Performance

On an Intel i7-1165G7 laptop with Node 24, `computeWorld` takes about 12 µs for 100 bones and 1.1 ms for 10,000; adding `computeSkinMatrices` brings those to 19 µs and 1.7 ms. See [benchmarks](../benchmarks.md). `test/fk-alloc.test.js` checks that both allocate nothing.
