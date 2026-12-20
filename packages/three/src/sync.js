// @ts-check

/** @typedef {import('./bridge.js').ThreeSkeletonLike} ThreeSkeletonLike */

/** @type {WeakMap<object, WeakMap<object, Int32Array>>} */
const maps = new WeakMap();

/**
 * Writes a Marrow pose into a Three.js skeleton, matching bones by name. Bones that exist on only
 * one side are left alone. The name match is worked out on the first call for each pair of
 * skeletons and cached, so later calls are allocation-free.
 * @param {import('@marrowjs/core').Skeleton} skeleton
 * @param {import('@marrowjs/core').Pose} pose A pose of `skeleton`.
 * @param {ThreeSkeletonLike} threeSkeleton
 * @returns {ThreeSkeletonLike} threeSkeleton
 */
export function syncToThree(skeleton, pose, threeSkeleton) {
  const bones = threeSkeleton.bones;
  const map = mapFor(skeleton, threeSkeleton);
  const t = pose.translations;
  const r = pose.rotations;
  const s = pose.scales;
  for (let i = 0; i < map.length; i++) {
    const b = map[i];
    if (b < 0) continue;
    const bone = bones[b];
    bone.position.set(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]);
    bone.quaternion.set(r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]);
    bone.scale.set(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]);
  }
  return threeSkeleton;
}

/**
 * The Three bone index for each Marrow bone, or -1.
 * @param {import('@marrowjs/core').Skeleton} skeleton
 * @param {ThreeSkeletonLike} threeSkeleton
 */
function mapFor(skeleton, threeSkeleton) {
  let bySkeleton = maps.get(threeSkeleton);
  if (!bySkeleton) {
    bySkeleton = new WeakMap();
    maps.set(threeSkeleton, bySkeleton);
  }
  let map = bySkeleton.get(skeleton);
  if (!map || map.length !== skeleton.boneCount) {
    const byName = new Map(threeSkeleton.bones.map((bone, i) => [bone.name, i]));
    map = Int32Array.from(skeleton.names, (name) => byName.get(name) ?? -1);
    bySkeleton.set(skeleton, map);
  }
  return map;
}
