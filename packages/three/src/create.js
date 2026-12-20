// @ts-check
import { Bone, Matrix4, Skeleton } from 'three';

/**
 * Builds a `THREE.Skeleton` matching a Marrow skeleton: one named `THREE.Bone` per bone, parented
 * the same way and placed in the bind pose, with Marrow's inverse bind matrices. Bone `i` of the
 * result is bone `i` of `skeleton`, so mesh joint indices carry over unchanged.
 *
 * Add the root bones (those whose `parent` is null) to the scene or to the skinned mesh, then
 * call `mesh.bind(threeSkeleton)`.
 * @param {import('@marrowjs/core').Skeleton} skeleton
 * @returns {Skeleton}
 */
export function createThreeSkeleton(skeleton) {
  const t = skeleton.bindTranslations;
  const r = skeleton.bindRotations;
  const s = skeleton.bindScales;
  const bones = skeleton.names.map((name, i) => {
    const bone = new Bone();
    bone.name = name;
    bone.position.set(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]);
    bone.quaternion.set(r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]);
    bone.scale.set(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]);
    return bone;
  });
  bones.forEach((bone, i) => {
    const p = skeleton.parents[i];
    if (p >= 0) bones[p].add(bone);
  });
  const inverses = bones.map((_, i) => new Matrix4().fromArray(skeleton.inverseBind, i * 16));
  return new Skeleton(bones, inverses);
}
