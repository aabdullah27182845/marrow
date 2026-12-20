import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton, quat } from '@marrowjs/core';
import { solveCCD, solveFABRIK, solveLookAt, solveTwoBone } from '@marrowjs/ik';
import { distance, positionsOf, segmentLengths } from './helpers.js';

/** A straight chain from the origin along `axis`, one bone per entry of `offsets`. */
function straightChain(offsets, axis = [1, 0, 0]) {
  const skeleton = createSkeleton({
    names: offsets.map((_, i) => `b${i}`),
    parents: offsets.map((_, i) => i - 1),
    bindTranslations: offsets.flatMap((x) => axis.map((c) => c * x)),
    bindRotations: offsets.flatMap(() => [0, 0, 0, 1]),
  });
  return { skeleton, pose: createPose(skeleton), chain: offsets.map((_, i) => i) };
}

describe.each([
  ['solveCCD', solveCCD],
  ['solveFABRIK', solveFABRIK],
])('%s on degenerate geometry', (_name, solve) => {
  it('folds back for a target directly behind the tip', () => {
    const { skeleton, pose, chain } = straightChain([0, 1, 1, 1]);
    const target = [-1, 0, 0];
    expect(solve(skeleton, pose, { chain, target, iterations: 50 })).toBe(true);
    expect(distance(positionsOf(skeleton, pose, chain).at(-1), target)).toBeLessThan(1e-3);
  });

  it.each([[[1.5, 0, 0]], [[2.5, 0, 0]], [[0.2, 0, 0]]])(
    'bends a straight chain to reach %j on its own line',
    (target) => {
      const { skeleton, pose, chain } = straightChain([0, 1, 1, 1]);
      expect(solve(skeleton, pose, { chain, target, iterations: 50 })).toBe(true);
      expect(distance(positionsOf(skeleton, pose, chain).at(-1), target)).toBeLessThan(1e-3);
    },
  );

  it('bends a straight vertical chain to reach a target on its own line', () => {
    const { skeleton, pose, chain } = straightChain([0, 1, 1, 1], [0, 1, 0]);
    expect(solve(skeleton, pose, { chain, target: [0, 2.2, 0], iterations: 50 })).toBe(true);
  });

  it('leaves the pose alone when the tip is already on the target', () => {
    const { skeleton, pose, chain } = straightChain([0, 1, 1, 1]);
    expect(solve(skeleton, pose, { chain, target: [2.9999, 0, 0.0005] })).toBe(true);
    pose.rotations.forEach((x, i) => expect(x).toBeCloseTo(i % 4 === 3 ? 1 : 0, 6));
  });

  it('handles joints that coincide and a target on a joint', () => {
    const { skeleton, pose, chain } = straightChain([0, 1, 0, 1]);
    const before = segmentLengths(positionsOf(skeleton, pose, chain));
    solve(skeleton, pose, { chain, target: [1, 0, 0], iterations: 5 });
    expect(solve(skeleton, pose, { chain, target: [0.5, 0.8, 0], iterations: 50 })).toBe(true);
    const after = positionsOf(skeleton, pose, chain);
    segmentLengths(after).forEach((l, i) => expect(l).toBeCloseTo(before[i], 5));
    expect(distance(after.at(-1), [0.5, 0.8, 0])).toBeLessThan(1e-3);
  });

  it('does nothing for an out-of-reach target at the root of a zero-length chain', () => {
    const { skeleton, pose, chain } = straightChain([0, 0, 0]);
    expect(solve(skeleton, pose, { chain, target: [0, 0, 0] })).toBe(true);
    expect(solve(skeleton, pose, { chain, target: [1, 0, 0] })).toBe(false);
    expect(Array.from(pose.rotations)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });
});

describe('solveTwoBone on degenerate geometry', () => {
  it('leaves a straight limb alone when the pole and target sit on the root', () => {
    const { skeleton, pose } = straightChain([0, 1, 1]);
    const options = { root: 0, mid: 1, tip: 2, target: [0, 0, 0], pole: [0, 0, 0] };
    expect(solveTwoBone(skeleton, pose, options)).toBe(false);
    expect(positionsOf(skeleton, pose, [2])[0]).toEqual([2, 0, 0]);
  });

  it('bends a straight limb when the pole lies along it', () => {
    const { skeleton, pose } = straightChain([0, 1, 1]);
    const target = [1.5, 0, 0];
    expect(solveTwoBone(skeleton, pose, { root: 0, mid: 1, tip: 2, target, pole: [5, 0, 0] })).toBe(
      true,
    );
    expect(distance(positionsOf(skeleton, pose, [2])[0], target)).toBeLessThan(1e-5);
  });

  it('bends a straight vertical limb when the pole lies along it', () => {
    const skeleton = createSkeleton({
      names: ['hip', 'knee', 'ankle'],
      parents: [-1, 0, 1],
      bindTranslations: [0, 0, 0, 0, -1, 0, 0, -1, 0],
      bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
    });
    const pose = createPose(skeleton);
    const target = [0, -1.2, 0];
    expect(
      solveTwoBone(skeleton, pose, { root: 0, mid: 1, tip: 2, target, pole: [0, -3, 0] }),
    ).toBe(true);
    expect(distance(positionsOf(skeleton, pose, [2])[0], target)).toBeLessThan(1e-5);
  });

  it('folds an equal-length limb onto the root for a target at the root', () => {
    const { skeleton, pose } = straightChain([0, 1, 1]);
    const options = { root: 0, mid: 1, tip: 2, target: [0, 0, 0], pole: [0, 1, 0] };
    expect(solveTwoBone(skeleton, pose, options)).toBe(true);
    const [root, knee, tip] = positionsOf(skeleton, pose, [0, 1, 2]);
    expect(distance(tip, root)).toBeLessThan(1e-5);
    expect(distance(knee, root)).toBeCloseTo(1, 5);
  });

  it('skips a limb with a zero-length bone', () => {
    const { skeleton, pose } = straightChain([0, 0, 1]);
    expect(solveTwoBone(skeleton, pose, { root: 0, mid: 1, tip: 2, target: [0, 1, 0] })).toBe(true);
    expect(distance(positionsOf(skeleton, pose, [2])[0], [0, 1, 0])).toBeLessThan(1e-5);
  });
});

describe('solveLookAt on degenerate geometry', () => {
  it('aims straight up without a defined roll', () => {
    const { skeleton, pose } = straightChain([0, 1]);
    expect(solveLookAt(skeleton, pose, { bone: 1, target: [1, 5, 0] })).toBe(true);
  });

  it('limits a turn of more than a half rotation the short way', () => {
    const { skeleton, pose } = straightChain([0, 1]);
    // Upside down and facing away: aiming and rolling upright compose to a large turn.
    pose.rotations.set(quat.fromAxisAngle(quat.create(), [0, 0, 1], 3), 4);
    const reached = solveLookAt(skeleton, pose, { bone: 1, target: [1, 0.1, -3], maxAngle: 0.5 });
    expect(reached).toBe(false);
    const q = pose.rotations.subarray(4, 8);
    const before = quat.fromAxisAngle(quat.create(), [0, 0, 1], 3);
    const cos = Math.abs(q[0] * before[0] + q[1] * before[1] + q[2] * before[2] + q[3] * before[3]);
    expect(2 * Math.acos(Math.min(1, cos))).toBeCloseTo(0.5, 4);
  });
});
