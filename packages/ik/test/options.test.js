import { describe, expect, it } from 'vitest';
import { quat } from '@marrowjs/core';
import { createIKScratch, solveCCD, solveFABRIK, solveLookAt, solveTwoBone } from '@marrowjs/ik';
import { copyPose, randomChainSkeleton, randomPose, seededRandom } from './helpers.js';

function setup(seed = 1) {
  const rand = seededRandom(seed);
  const { skeleton, chain } = randomChainSkeleton(rand, 4, true);
  return { skeleton, chain, pose: randomPose(rand, skeleton, chain, 1), target: [0.4, 0.8, -0.3] };
}

/** Every solver, called on the first bones of `chain`. */
const solvers = [
  ['solveCCD', (s, p, chain, o, scratch) => solveCCD(s, p, { chain, ...o }, scratch)],
  ['solveFABRIK', (s, p, chain, o, scratch) => solveFABRIK(s, p, { chain, ...o }, scratch)],
  [
    'solveTwoBone',
    (s, p, chain, o, scratch) =>
      solveTwoBone(s, p, { root: chain[0], mid: chain[1], tip: chain[2], ...o }, scratch),
  ],
  [
    'solveLookAt',
    (s, p, chain, o, scratch) => solveLookAt(s, p, { bone: chain[1], ...o }, scratch),
  ],
];

describe.each(solvers)('%s options', (_name, solve) => {
  it('blends the solved local rotations with the incoming pose by weight', () => {
    const { skeleton, chain, pose, target } = setup();
    const incoming = copyPose(pose);
    const full = copyPose(pose);
    solve(skeleton, full, chain, { target });
    solve(skeleton, pose, chain, { target, weight: 0.3 });
    for (const b of chain) {
      const range = [b * 4, b * 4 + 4];
      const expected = quat.slerp(
        quat.create(),
        incoming.rotations.subarray(...range),
        full.rotations.subarray(...range),
        0.3,
      );
      const actual = pose.rotations.subarray(...range);
      const cos = Math.abs(expected.reduce((sum, x, i) => sum + x * actual[i], 0));
      expect(cos).toBeCloseTo(1, 6);
    }
  });

  it('gives the same result with an explicit scratch', () => {
    const a = setup(2);
    const b = setup(2);
    const ra = solve(a.skeleton, a.pose, a.chain, { target: a.target });
    const rb = solve(
      b.skeleton,
      b.pose,
      b.chain,
      { target: b.target },
      createIKScratch(b.skeleton),
    );
    expect(rb).toBe(ra);
    expect(copyPose(b.pose)).toEqual(copyPose(a.pose));
  });

  it('carries no state from one call to the next', () => {
    const a = setup(3);
    const b = setup(3);
    const other = setup(4);
    const larger = a.skeleton.boneCount > other.skeleton.boneCount ? a : other;
    const scratch = createIKScratch(larger.skeleton);
    solve(a.skeleton, a.pose, a.chain, { target: a.target }, scratch);
    solve(other.skeleton, other.pose, other.chain, { target: [-1, 0.2, 0.5] }, scratch);
    solve(b.skeleton, b.pose, b.chain, { target: b.target }, scratch);
    expect(copyPose(b.pose)).toEqual(copyPose(a.pose));
  });

  it('rejects bad targets, weights and tolerances', () => {
    const { skeleton, chain, pose } = setup();
    expect(() => solve(skeleton, pose, chain, { target: [0, 1] })).toThrow(/target/);
    expect(() => solve(skeleton, pose, chain, { target: [0, NaN, 1] })).toThrow(/target/);
    expect(() => solve(skeleton, pose, chain, { target: [0, 1, 0], weight: 2 })).toThrow(/weight/);
    expect(() => solve(skeleton, pose, chain, { target: [0, 1, 0], tolerance: -1 })).toThrow(
      /tolerance/,
    );
  });

  it('rejects a scratch made for a smaller skeleton', () => {
    const { skeleton, chain, pose, target } = setup();
    const small = createIKScratch({ boneCount: 1 });
    expect(() => solve(skeleton, pose, chain, { target }, small)).toThrow(/scratch/);
  });
});

describe('chain validation', () => {
  it.each([
    ['solveCCD', solveCCD],
    ['solveFABRIK', solveFABRIK],
  ])('%s checks the chain, iterations and constraints', (name, solve) => {
    const { skeleton, chain, pose, target } = setup();
    const run = (o) => () => solve(skeleton, pose, { chain, target, ...o });
    expect(run({ chain: [chain[0]] })).toThrow(/at least two/);
    expect(run({ chain: null })).toThrow(/at least two/);
    expect(run({ chain: [chain[0], 99] })).toThrow(/out of range/);
    expect(run({ chain: [chain[1], chain[0]] })).toThrow(/not a descendant/);
    expect(run({ iterations: 1.5 })).toThrow(/iterations/);
    expect(run({ constraints: [null] })).toThrow(/one entry per chain bone/);
    expect(run({ chain: [chain[0], -1] })).toThrow(new RegExp(`${name}: bone -1`));
  });

  it('solveTwoBone checks its bones and pole', () => {
    const { skeleton, chain, pose, target } = setup();
    const [root, mid, tip] = chain;
    expect(() => solveTwoBone(skeleton, pose, { root, mid, target })).toThrow(/bone indices/);
    expect(() => solveTwoBone(skeleton, pose, { root: tip, mid, tip: root, target })).toThrow(
      /descendant/,
    );
    expect(() => solveTwoBone(skeleton, pose, { root, mid, tip, target, pole: [1] })).toThrow(
      /pole/,
    );
  });

  it('solveLookAt checks its bone, axes and maxAngle', () => {
    const { skeleton, chain, pose, target } = setup();
    const bone = chain[1];
    expect(() => solveLookAt(skeleton, pose, { target })).toThrow(/bone index/);
    expect(() => solveLookAt(skeleton, pose, { bone, target, forward: [0, 0, 0] })).toThrow(
      /non-zero/,
    );
    expect(() => solveLookAt(skeleton, pose, { bone, target, up: 'y' })).toThrow(/up/);
    expect(() => solveLookAt(skeleton, pose, { bone, target, maxAngle: -1 })).toThrow(/maxAngle/);
  });
});
