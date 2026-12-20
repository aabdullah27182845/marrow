import { computeWorld, createPose, createSkeleton, quat } from '@marrowjs/core';

/**
 * Deterministic pseudo-random numbers in [0, 1) (mulberry32).
 * @param {number} seed
 * @returns {() => number}
 */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniformly distributed random unit quaternion. */
export function randomQuat(rand) {
  const u1 = rand();
  const u2 = rand() * 2 * Math.PI;
  const u3 = rand() * 2 * Math.PI;
  const a = Math.sqrt(1 - u1);
  const b = Math.sqrt(u1);
  return [a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3)];
}

/** Random rotation of at most `maxAngle` radians about a random axis. */
export function smallQuat(rand, maxAngle) {
  const axis = randomUnit(rand);
  return Array.from(quat.fromAxisAngle(quat.create(), axis, (rand() * 2 - 1) * maxAngle));
}

/** Random unit vector. */
export function randomUnit(rand) {
  for (;;) {
    const v = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
    const len = Math.hypot(...v);
    if (len > 0.1 && len <= 1) return v.map((c) => c / len);
  }
}

/**
 * A skeleton holding one IK chain of `links` bones under a root bone, with random bind
 * rotations and bone offsets. When `extras` is set, some chain bones get a non-chain bone in
 * between (as twist bones do) and side branches, so chains are not just parent-child pairs.
 * @returns {{ skeleton: ReturnType<typeof createSkeleton>, chain: number[] }}
 */
export function randomChainSkeleton(rand, links, extras = false) {
  const parents = [-1];
  const translations = [rand() - 0.5, rand() - 0.5, rand() - 0.5];
  const rotations = [...randomQuat(rand)];
  const chain = [];
  let parent = 0;
  const add = (p, length) => {
    parents.push(p);
    const dir = randomUnit(rand);
    translations.push(dir[0] * length, dir[1] * length, dir[2] * length);
    rotations.push(...randomQuat(rand));
    return parents.length - 1;
  };
  for (let i = 0; i < links; i++) {
    if (extras && i > 0 && rand() < 0.3) parent = add(parent, 0.2 + rand() * 0.5);
    if (extras && rand() < 0.3) add(parent, 0.3);
    parent = add(parent, i === 0 ? 0.5 : 0.3 + rand());
    chain.push(parent);
  }
  const skeleton = createSkeleton({
    names: parents.map((_, i) => `bone${i}`),
    parents,
    bindTranslations: translations,
    bindRotations: rotations,
  });
  return { skeleton, chain };
}

/** Pose with every chain bone's rotation randomly perturbed from bind. */
export function randomPose(rand, skeleton, chain, maxAngle = 1) {
  const pose = createPose(skeleton);
  for (const b of chain) {
    const r = quat.multiply(
      quat.create(),
      pose.rotations.subarray(b * 4, b * 4 + 4),
      smallQuat(rand, maxAngle),
    );
    pose.rotations.set(r, b * 4);
  }
  return pose;
}

/** World positions of the given bones, as `[x, y, z]` arrays. */
export function positionsOf(skeleton, pose, bones) {
  const world = computeWorld(skeleton, pose, new Float32Array(16 * skeleton.boneCount));
  return bones.map((b) => [world[b * 16 + 12], world[b * 16 + 13], world[b * 16 + 14]]);
}

export function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Distances between consecutive points. */
export function segmentLengths(points) {
  return points.slice(1).map((p, i) => distance(points[i], p));
}

/**
 * How far, in radians, a bone's local rotation lies outside a constraint (0 when inside).
 * Written against `@marrowjs/core` rather than the solver's own kernels, as an independent check.
 */
export function violation(constraint, bindRotation, localRotation) {
  const r = quat.multiply(quat.create(), quat.invert(quat.create(), bindRotation), localRotation);
  if (r[3] < 0) r.forEach((c, i) => (r[i] = -c));
  const { axis, min, max } = constraint;
  const along = r[0] * axis[0] + r[1] * axis[1] + r[2] * axis[2];
  const twist = quat.normalize(quat.create(), [
    axis[0] * along,
    axis[1] * along,
    axis[2] * along,
    r[3],
  ]);
  const twistAngle = 2 * Math.atan2(along, r[3]);
  const swing = quat.multiply(quat.create(), r, quat.invert(quat.create(), twist));
  const swingAngle = 2 * Math.atan2(Math.hypot(swing[0], swing[1], swing[2]), Math.abs(swing[3]));
  const outside = (a) => Math.max(0, min - a, a - max);
  if (constraint.type === 'hinge') return Math.max(swingAngle, outside(twistAngle));
  if (constraint.type === 'twist') return outside(twistAngle);
  return Math.max(0, swingAngle - max);
}

export function copyPose(pose) {
  return {
    translations: pose.translations.slice(),
    rotations: pose.rotations.slice(),
    scales: pose.scales.slice(),
  };
}
