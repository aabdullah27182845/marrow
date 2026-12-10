// @ts-check
import { composeAt, multiplyAt } from './mat4-at.js';

/** @typedef {import('./skeleton.js').Skeleton} Skeleton */
/** @typedef {import('./pose.js').Pose} Pose */

const local = new Float32Array(16);

/**
 * Forward kinematics over raw TRS buffers. Bones must be sorted so `parents[i] < i`.
 * Allocation-free.
 * @param {ArrayLike<number>} parents
 * @param {ArrayLike<number>} translations Length `3n`.
 * @param {ArrayLike<number>} rotations Length `4n`.
 * @param {ArrayLike<number>} scales Length `3n`.
 * @param {number} boneCount
 * @param {Float32Array} out Length `16n`. Receives world matrices.
 * @returns {Float32Array} out
 */
export function computeWorldFromTRS(parents, translations, rotations, scales, boneCount, out) {
  for (let i = 0; i < boneCount; i++) {
    const p = parents[i];
    if (p < 0) {
      composeAt(out, i * 16, translations, i * 3, rotations, i * 4, scales, i * 3);
    } else {
      composeAt(local, 0, translations, i * 3, rotations, i * 4, scales, i * 3);
      multiplyAt(out, i * 16, out, p * 16, local, 0);
    }
  }
  return out;
}

/**
 * Forward kinematics: computes each bone's world matrix from the local pose. Allocation-free.
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @param {Float32Array} out `Float32Array(16 * boneCount)`. Receives column-major world matrices.
 * @returns {Float32Array} out
 */
export function computeWorld(skeleton, pose, out) {
  return computeWorldFromTRS(
    skeleton.parents,
    pose.translations,
    pose.rotations,
    pose.scales,
    skeleton.boneCount,
    out,
  );
}

/**
 * Skinning matrices: `world * inverseBind` for every bone, ready to upload to a renderer.
 * Allocation-free.
 * @param {Skeleton} skeleton
 * @param {Float32Array} worldMatrices Output of {@link computeWorld}.
 * @param {Float32Array} out `Float32Array(16 * boneCount)`. May alias `worldMatrices`.
 * @returns {Float32Array} out
 */
export function computeSkinMatrices(skeleton, worldMatrices, out) {
  const inverseBind = skeleton.inverseBind;
  for (let i = 0, o = 0; i < skeleton.boneCount; i++, o += 16) {
    multiplyAt(out, o, worldMatrices, o, inverseBind, o);
  }
  return out;
}
