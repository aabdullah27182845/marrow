// @ts-check
import { addBone, amount, blendBone, subtractBone } from './bone-blend.js';

/**
 * Anything shaped like a `@marrowjs/core` pose. Every pose passed to one call must have the same
 * bone count.
 * @typedef {object} PoseLike
 * @property {Float32Array} translations Length `3n`.
 * @property {Float32Array} rotations Length `4n`.
 * @property {Float32Array} scales Length `3n`.
 */

/**
 * Blends two poses: translations and scales lerp, rotations slerp along the shortest path. `t`
 * is clamped to `[0, 1]`; 0 copies `a` exactly and 1 copies `b` exactly. `out` may be `a` or
 * `b`. Allocation-free.
 * @param {PoseLike} a
 * @param {PoseLike} b
 * @param {number} t
 * @param {PoseLike} out
 * @returns {PoseLike} out
 */
export function blendPoses(a, b, t, out) {
  amount[0] = t;
  const n = out.rotations.length >> 2;
  for (let i = 0; i < n; i++) blendBone(a, b, out, i);
  return out;
}

/**
 * Layers an additive pose on top of `base`, scaled by `weight`. Additive poses hold differences
 * from a reference pose, as made by `subtractPoses`: translations add, scales multiply, and
 * rotations post-multiply (`base * additive`). Weight 0 copies `base`; weights above 1
 * exaggerate. `out` may be `base`. Allocation-free.
 * @param {PoseLike} base
 * @param {PoseLike} additive
 * @param {number} weight
 * @param {PoseLike} out
 * @returns {PoseLike} out
 */
export function addPoses(base, additive, weight, out) {
  amount[0] = weight;
  const n = out.rotations.length >> 2;
  for (let i = 0; i < n; i++) addBone(base, additive, out, i);
  return out;
}

/**
 * Makes an additive pose: the difference of `pose` from `reference`, so that
 * `addPoses(reference, additive, 1, out)` gives `pose` back. A zero scale in `reference` gives a
 * scale ratio of 1. `out` may be either input. Allocation-free.
 * @param {PoseLike} pose
 * @param {PoseLike} reference Usually the clip's first frame or the bind pose.
 * @param {PoseLike} out
 * @returns {PoseLike} out
 */
export function subtractPoses(pose, reference, out) {
  const n = out.rotations.length >> 2;
  for (let i = 0; i < n; i++) subtractBone(pose, reference, out, i);
  return out;
}

/**
 * Limits `pose` to the bones a mask selects, in place. Each bone moves from `base` toward
 * `pose` by its mask weight: 1 keeps the bone as it is in `pose`, 0 replaces it with `base`, and
 * values between blend. Pass the bind pose as `base` to isolate bones, or another layer's pose
 * to combine layers (upper body from one clip, legs from another). Allocation-free.
 * @param {PoseLike} pose Modified in place.
 * @param {PoseLike} base For example `createPose(skeleton)`, which holds the bind pose.
 * @param {ArrayLike<number>} mask One weight per bone, usually from `createMask`.
 * @returns {PoseLike} pose
 */
export function applyMask(pose, base, mask) {
  const n = pose.rotations.length >> 2;
  for (let i = 0; i < n; i++) {
    const w = mask[i];
    if (w >= 1) continue;
    amount[0] = w;
    blendBone(base, pose, pose, i);
  }
  return pose;
}

/**
 * Builds a mask for `applyMask`: weight 1 for the named bones and, unless `descendants` is
 * false, every bone below them; 0 for the rest.
 * @param {{ boneCount: number, parents: Int16Array | Int32Array, indexOf(name: string): number }} skeleton
 * @param {Array<string | number>} bones Bone names or indices.
 * @param {{ descendants?: boolean, weight?: number }} [options] `weight` (default 1) is the value
 *   written for selected bones.
 * @returns {Float32Array}
 */
export function createMask(skeleton, bones, { descendants = true, weight = 1 } = {}) {
  const mask = new Float32Array(skeleton.boneCount);
  for (const bone of bones) {
    const index = typeof bone === 'string' ? skeleton.indexOf(bone) : bone;
    if (!Number.isInteger(index) || index < 0 || index >= skeleton.boneCount) {
      throw new Error(`createMask: unknown bone ${JSON.stringify(bone)}`);
    }
    mask[index] = weight;
  }
  if (descendants) {
    // Parents come before children, so one forward pass spreads the selection down the tree.
    for (let i = 0; i < skeleton.boneCount; i++) {
      const p = skeleton.parents[i];
      if (p >= 0 && mask[p] !== 0 && mask[i] === 0) mask[i] = mask[p];
    }
  }
  return mask;
}
