import { createPose, createSkeleton } from '@marrowjs/core';

/** Deterministic pseudo-random numbers in [0, 1) (mulberry32). */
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

/** A random unit quaternion. */
export function randomQuat(rand) {
  const q = [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5];
  const length = Math.hypot(...q);
  return q.map((c) => c / length);
}

/** A random tree of `count` bones with random bind transforms, including non-uniform scale. */
export function randomSkeleton(rand, count = 40) {
  return createSkeleton({
    names: Array.from({ length: count }, (_, i) => `b${i}`),
    parents: Array.from({ length: count }, (_, i) => (i === 0 ? -1 : Math.floor(rand() * i))),
    bindTranslations: Array.from({ length: count * 3 }, () => rand() - 0.5),
    bindRotations: Array.from({ length: count }, () => randomQuat(rand)).flat(),
    bindScales: Array.from({ length: count * 3 }, () => 0.8 + 0.4 * rand()),
  });
}

/** A random pose of `skeleton`. */
export function randomPose(rand, skeleton) {
  const pose = createPose(skeleton);
  for (let i = 0; i < skeleton.boneCount; i++) {
    pose.translations.set([rand() - 0.5, rand() - 0.5, rand() - 0.5], i * 3);
    pose.rotations.set(randomQuat(rand), i * 4);
    pose.scales.set([0.8 + 0.4 * rand(), 0.8 + 0.4 * rand(), 0.8 + 0.4 * rand()], i * 3);
  }
  return pose;
}

/** Asserts two matrices (or any number arrays) match within `eps`. */
export function closeTo(expect, actual, expected, eps) {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < actual.length; i++) {
    if (Math.abs(actual[i] - expected[i]) > eps) {
      throw new Error(`element ${i}: ${actual[i]} differs from ${expected[i]} by more than ${eps}`);
    }
  }
}
