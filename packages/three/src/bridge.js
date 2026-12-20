// @ts-check
import { createPose, createSkeleton } from '@marrowjs/core';

/**
 * @typedef {object} ThreeBoneLike The parts of a `THREE.Bone` the adapter uses.
 * @property {string} name
 * @property {ThreeBoneLike | null} parent
 * @property {{ x: number, y: number, z: number, set: (x: number, y: number, z: number) => unknown }} position
 * @property {{ x: number, y: number, z: number, w: number, set: (x: number, y: number, z: number, w: number) => unknown }} quaternion
 * @property {{ x: number, y: number, z: number, set: (x: number, y: number, z: number) => unknown }} scale
 */
/**
 * @typedef {object} ThreeSkeletonLike The parts of a `THREE.Skeleton` the adapter uses.
 * @property {ThreeBoneLike[]} bones
 * @property {{ elements: ArrayLike<number> }[]} boneInverses
 */

/**
 * Wraps the skeleton of a `THREE.SkinnedMesh` (or a `THREE.Skeleton`) in a Marrow skeleton, so
 * Marrow can animate a mesh that Three.js loaded.
 *
 * Bone `i` of `skeleton` drives `bones[i]`. Bones are reordered parent-first where Three's order
 * isn't, and the bind pose is read from the bones' current local transforms, so create the bridge
 * while the mesh is in its bind pose (as loaders leave it). Inverse bind matrices are copied from
 * the Three skeleton. Bones without a name are called `bone<index>`, and repeated names get the
 * bone's index appended.
 *
 * Marrow world matrices are relative to the root bone's parent object, so they equal
 * `bone.matrixWorld` when that parent sits at the origin, and differ by the parent's world matrix
 * otherwise.
 * @param {{ skeleton: ThreeSkeletonLike } | ThreeSkeletonLike} source A skinned mesh or a skeleton.
 */
export function createThreeSkeletonBridge(source) {
  const threeSkeleton = 'bones' in source ? source : source?.skeleton;
  if (!threeSkeleton || !Array.isArray(threeSkeleton.bones) || threeSkeleton.bones.length === 0) {
    throw new Error('createThreeSkeletonBridge: expected a SkinnedMesh or Skeleton with bones');
  }
  const original = threeSkeleton.bones;
  const set = new Set(original);
  /** @type {ThreeBoneLike[]} */
  const bones = [];
  const placed = new Set();
  const place = (/** @type {ThreeBoneLike} */ bone) => {
    if (placed.has(bone)) return;
    placed.add(bone);
    if (bone.parent && set.has(bone.parent)) place(bone.parent);
    bones.push(bone);
  };
  for (const bone of original) {
    let ancestor = bone.parent?.parent ?? null;
    while (ancestor && !set.has(ancestor)) ancestor = ancestor.parent;
    if (ancestor && !set.has(/** @type {ThreeBoneLike} */ (bone.parent))) {
      throw new Error(
        `createThreeSkeletonBridge: bone "${bone.name}" is separated from its parent bone by ` +
          'a non-bone object; Marrow needs bones to be direct children of bones',
      );
    }
    place(bone);
  }

  const seen = new Set();
  const names = bones.map((bone) => {
    const index = original.indexOf(bone);
    let name = bone.name || `bone${index}`;
    if (seen.has(name)) name = `${name}${index}`;
    seen.add(name);
    return name;
  });
  const inverseBind = new Float32Array(16 * bones.length);
  bones.forEach((bone, i) => {
    const inverse = threeSkeleton.boneInverses[original.indexOf(bone)];
    if (inverse) inverseBind.set(Array.from(inverse.elements), i * 16);
  });
  const skeleton = createSkeleton({
    names,
    parents: bones.map((bone) =>
      bone.parent && set.has(bone.parent) ? bones.indexOf(bone.parent) : -1,
    ),
    bindTranslations: bones.flatMap(({ position: p }) => [p.x, p.y, p.z]),
    bindRotations: bones.flatMap(({ quaternion: q }) => [q.x, q.y, q.z, q.w]),
    bindScales: bones.flatMap(({ scale: s }) => [s.x, s.y, s.z]),
    inverseBind: threeSkeleton.boneInverses.length > 0 ? inverseBind : undefined,
  });
  const pose = createPose(skeleton);
  const n = bones.length;

  /**
   * Writes a pose into the Three bones' local transforms. Allocation-free. Three.js recomputes
   * the bone matrices when it renders.
   * @param {import('@marrowjs/core').Pose} [from] Defaults to the bridge's own `pose`.
   */
  function applyPose(from = pose) {
    const t = from.translations;
    const r = from.rotations;
    const s = from.scales;
    for (let i = 0; i < n; i++) {
      const bone = bones[i];
      bone.position.set(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]);
      bone.quaternion.set(r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]);
      bone.scale.set(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]);
    }
  }

  /**
   * Reads the Three bones' current local transforms into a pose, for example after a
   * `THREE.AnimationMixer` update. Allocation-free.
   * @param {import('@marrowjs/core').Pose} [out] Defaults to the bridge's own `pose`.
   */
  function readPose(out = pose) {
    for (let i = 0; i < n; i++) {
      const { position: p, quaternion: q, scale: s } = bones[i];
      out.translations[i * 3] = p.x;
      out.translations[i * 3 + 1] = p.y;
      out.translations[i * 3 + 2] = p.z;
      out.rotations[i * 4] = q.x;
      out.rotations[i * 4 + 1] = q.y;
      out.rotations[i * 4 + 2] = q.z;
      out.rotations[i * 4 + 3] = q.w;
      out.scales[i * 3] = s.x;
      out.scales[i * 3 + 1] = s.y;
      out.scales[i * 3 + 2] = s.z;
    }
    return out;
  }

  return { skeleton, pose, bones, threeSkeleton, applyPose, readPose };
}
