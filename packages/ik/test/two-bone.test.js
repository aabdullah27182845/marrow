import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import { solveTwoBone } from '@marrowjs/ik';
import {
  copyPose,
  distance,
  positionsOf,
  randomChainSkeleton,
  randomPose,
  randomUnit,
  seededRandom,
  segmentLengths,
} from './helpers.js';

const CASES = 200;
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function randomLimb(rand) {
  const { skeleton, chain } = randomChainSkeleton(rand, 3, true);
  const [root, mid, tip] = chain;
  return { skeleton, chain, root, mid, tip, pose: randomPose(rand, skeleton, chain, 1) };
}

/** An arm along +X: shoulder at the origin, elbow at x = 1, wrist at x = 2. */
function straightArm() {
  const skeleton = createSkeleton({
    names: ['shoulder', 'elbow', 'wrist'],
    parents: [-1, 0, 1],
    bindTranslations: [0, 0, 0, 1, 0, 0, 1, 0, 0],
    bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
  });
  return { skeleton, pose: createPose(skeleton), root: 0, mid: 1, tip: 2 };
}

describe('solveTwoBone', () => {
  it('puts the elbow where the law of cosines says, on the pole side', () => {
    const { skeleton, pose, root, mid, tip } = straightArm();
    const reached = solveTwoBone(skeleton, pose, {
      root,
      mid,
      tip,
      target: [1.4, 0, 0],
      pole: [0, 1, 0],
    });
    expect(reached).toBe(true);
    const [, elbow, wrist] = positionsOf(skeleton, pose, [0, 1, 2]);
    expect(elbow[0]).toBeCloseTo(0.7, 5);
    expect(elbow[1]).toBeCloseTo(Math.sqrt(1 - 0.49), 5);
    expect(elbow[2]).toBeCloseTo(0, 5);
    expect(distance(wrist, [1.4, 0, 0])).toBeLessThan(1e-5);
  });

  it(`reaches reachable targets and keeps bone lengths over ${CASES} seeded cases`, () => {
    const rand = seededRandom(11);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, root, mid, tip, pose } = randomLimb(rand);
      const target = positionsOf(skeleton, randomPose(rand, skeleton, chain, 3), chain)[2];
      const before = segmentLengths(positionsOf(skeleton, pose, chain));
      expect(solveTwoBone(skeleton, pose, { root, mid, tip, target }), `case ${c}`).toBe(true);
      const after = positionsOf(skeleton, pose, chain);
      expect(distance(after[2], target), `case ${c}`).toBeLessThan(1e-4);
      segmentLengths(after).forEach((l, i) => expect(Math.abs(l - before[i])).toBeLessThan(1e-4));
    }
  });

  it(`bends toward the pole over ${CASES} seeded cases`, () => {
    const rand = seededRandom(12);
    let skipped = 0;
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, root, mid, tip, pose } = randomLimb(rand);
      const target = positionsOf(skeleton, randomPose(rand, skeleton, chain, 3), chain)[2];
      const start = positionsOf(skeleton, pose, chain)[0];
      const pole = start.map((x, i) => x + randomUnit(rand)[i] * 2);
      solveTwoBone(skeleton, pose, { root, mid, tip, target, pole });
      const [r, m, w] = positionsOf(skeleton, pose, chain);
      const axis = sub(w, r).map((x) => x / distance(w, r));
      const reject = (p) => {
        const v = sub(p, r);
        const along = dot(v, axis);
        return v.map((x, i) => x - axis[i] * along);
      };
      const elbow = reject(m);
      const toPole = reject(pole);
      if (Math.hypot(...elbow) < 1e-3 || Math.hypot(...toPole) < 1e-3) {
        skipped++;
        continue;
      }
      const normal = cross(axis, toPole).map((x) => x / Math.hypot(...toPole));
      expect(Math.abs(dot(elbow, normal)), `case ${c} elbow in the pole plane`).toBeLessThan(1e-4);
      expect(dot(elbow, toPole), `case ${c} elbow on the pole side`).toBeGreaterThan(0);
    }
    expect(skipped, 'straight limbs have no bend plane to check').toBeLessThan(CASES / 20);
  });

  it(`fully extends toward far targets and folds for near ones over ${CASES} cases`, () => {
    const rand = seededRandom(13);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, root, mid, tip, pose } = randomLimb(rand);
      const start = positionsOf(skeleton, pose, chain);
      const [a, b] = segmentLengths(start);
      const far = c % 2 === 0;
      const dir = randomUnit(rand);
      const reach = far ? (a + b) * (1.01 + rand()) : Math.abs(a - b) * rand() * 0.99;
      const target = start[0].map((x, i) => x + dir[i] * reach);
      solveTwoBone(skeleton, pose, { root, mid, tip, target });
      const after = positionsOf(skeleton, pose, chain);
      const span = distance(after[2], after[0]);
      expect(span, `case ${c}`).toBeCloseTo(far ? a + b : Math.abs(a - b), 4);
      if (far) expect(dot(sub(after[2], after[0]), dir) / span).toBeGreaterThan(1 - 1e-6);
    }
  });

  it(`leaves the pose unchanged at weight 0 over ${CASES} cases`, () => {
    const rand = seededRandom(14);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, root, mid, tip, pose } = randomLimb(rand);
      const before = copyPose(pose);
      const target = randomUnit(rand);
      solveTwoBone(skeleton, pose, { root, mid, tip, target, pole: [0, 1, 0], weight: 0 });
      expect(copyPose(pose)).toEqual(before);
    }
  });

  it('accepts a straight limb with no pole and a target along the limb', () => {
    const { skeleton, pose, root, mid, tip } = straightArm();
    expect(solveTwoBone(skeleton, pose, { root, mid, tip, target: [1, 0, 0] })).toBe(true);
    const [r, m, w] = positionsOf(skeleton, pose, [0, 1, 2]);
    expect(distance(w, [1, 0, 0])).toBeLessThan(1e-5);
    expect(distance(m, r)).toBeCloseTo(1, 5);
  });
});
