// @ts-check

/** @typedef {import('./skeleton.js').Skeleton} Skeleton */

/**
 * Local transforms of every bone, packed bone by bone.
 * @typedef {object} Pose
 * @property {Float32Array} translations Length `3n`.
 * @property {Float32Array} rotations Length `4n`, unit quaternions `[x, y, z, w]`.
 * @property {Float32Array} scales Length `3n`.
 */

/**
 * Creates a pose initialised to the skeleton's bind pose.
 * @param {Skeleton} skeleton
 * @returns {Pose}
 */
export function createPose(skeleton) {
  return {
    translations: skeleton.bindTranslations.slice(),
    rotations: skeleton.bindRotations.slice(),
    scales: skeleton.bindScales.slice(),
  };
}

/**
 * Copies every bone transform from `src` into `dst`. Both poses must belong to skeletons with
 * the same bone count.
 * @param {Pose} src
 * @param {Pose} dst
 * @returns {Pose} dst
 */
export function copyPose(src, dst) {
  dst.translations.set(src.translations);
  dst.rotations.set(src.rotations);
  dst.scales.set(src.scales);
  return dst;
}

/**
 * Resets a pose to the skeleton's bind pose.
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @returns {Pose} pose
 */
export function resetToBind(skeleton, pose) {
  pose.translations.set(skeleton.bindTranslations);
  pose.rotations.set(skeleton.bindRotations);
  pose.scales.set(skeleton.bindScales);
  return pose;
}
