import { computeWorld, createPose, createSkeleton, quat } from '@marrowjs/core';

// A small humanoid: name, parent, bind-pose world position.
const JOINTS = [
  ['hips', null, [0, 1, 0]],
  ['spine', 'hips', [0, 1.3, 0]],
  ['head', 'spine', [0, 1.7, 0]],
  ['thighL', 'hips', [0.1, 0.95, 0]],
  ['shinL', 'thighL', [0.1, 0.5, 0]],
  ['footL', 'shinL', [0.1, 0.05, 0]],
  ['armL', 'spine', [0.2, 1.5, 0]],
  ['handL', 'armL', [0.6, 1.5, 0]],
];

/**
 * Builds the humanoid. `length(i)` scales bone `i`'s offset from its parent (or a root's height),
 * which changes proportions while keeping the bind pose's limb directions. `restRotation(i)` gives
 * each bone's world rotation in the bind pose; local transforms are derived so the joints land
 * in the same places whatever the rest rotations are.
 * @param {{ length?: (i: number) => number, restRotation?: (i: number) => number[], rename?: (name: string) => string }} [options]
 */
export function humanoid({
  length = () => 1,
  restRotation = () => [0, 0, 0, 1],
  rename = (n) => n,
} = {}) {
  const names = JOINTS.map(([n]) => n);
  const parents = JOINTS.map(([, p]) => (p === null ? -1 : names.indexOf(p)));
  const world = [];
  JOINTS.forEach(([, , p], i) => {
    const from = parents[i] < 0 ? [0, 0, 0] : JOINTS[parents[i]][2];
    const base = parents[i] < 0 ? [0, 0, 0] : world[parents[i]];
    const factor = length(i);
    world.push(p.map((c, k) => base[k] + (c - from[k]) * factor));
  });
  const rotations = JOINTS.map((_, i) => restRotation(i));
  const bindTranslations = [];
  const bindRotations = [];
  parents.forEach((p, i) => {
    if (p < 0) {
      bindTranslations.push(...world[i]);
      bindRotations.push(...rotations[i]);
      return;
    }
    const inverse = quat.invert([0, 0, 0, 0], rotations[p]);
    const offset = world[i].map((c, k) => c - world[p][k]);
    bindTranslations.push(...quat.rotateVec3([0, 0, 0], inverse, offset));
    bindRotations.push(...quat.multiply([0, 0, 0, 0], inverse, rotations[i]));
  });
  return createSkeleton({ names: names.map(rename), parents, bindTranslations, bindRotations });
}

/** A random unit quaternion; `spread` scales how far from the identity it tends to be. */
export function randomQuat(rand, spread = 1) {
  const q = [(rand() - 0.5) * spread, (rand() - 0.5) * spread, (rand() - 0.5) * spread, 1];
  return quat.normalize(q, q);
}

/** A pose that rotates every bone away from its bind rotation and moves the root. */
export function randomPose(rand, skeleton) {
  const pose = createPose(skeleton);
  for (let i = 0; i < skeleton.boneCount; i++) {
    const bind = skeleton.bindRotations.subarray(i * 4, i * 4 + 4);
    pose.rotations.set(quat.multiply([0, 0, 0, 0], bind, randomQuat(rand)), i * 4);
  }
  pose.translations[0] += rand() - 0.5;
  pose.translations[1] += rand() * 0.2;
  pose.translations[2] += rand() - 0.5;
  return pose;
}

/** Maps each bone of `skeleton` to the bone with the same index in `other`. */
export function sameOrder(skeleton, other = skeleton) {
  return Object.fromEntries(skeleton.names.map((n, i) => [n, other.names[i]]));
}

/** World-space joint positions of `pose`. */
export function jointPositions(skeleton, pose) {
  const world = new Float32Array(16 * skeleton.boneCount);
  computeWorld(skeleton, pose, world);
  return Array.from({ length: skeleton.boneCount }, (_, i) => [
    world[i * 16 + 12],
    world[i * 16 + 13],
    world[i * 16 + 14],
  ]);
}
