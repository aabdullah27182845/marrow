import { describe, expect, it } from 'vitest';
import {
  ballConstraint,
  hingeConstraint,
  solveCCD,
  solveFABRIK,
  twistConstraint,
} from '@marrowjs/ik';
import {
  copyPose,
  distance,
  positionsOf,
  randomChainSkeleton,
  randomPose,
  randomUnit,
  seededRandom,
  segmentLengths,
  violation,
} from './helpers.js';

const CASES = 200;

/** A random chain of 3 to 10 bones with a random starting pose. */
function randomCase(rand) {
  const { skeleton, chain } = randomChainSkeleton(rand, 3 + Math.floor(rand() * 8), true);
  return { skeleton, chain, pose: randomPose(rand, skeleton, chain, 1) };
}

/** Random constraints for every chain bone, mixing every kind and combination. */
function randomConstraints(rand, length) {
  return Array.from({ length }, () => {
    const kind = Math.floor(rand() * 5);
    const lo = -rand() * 2;
    const hi = rand() * 2;
    if (kind === 0) return null;
    if (kind === 1) return hingeConstraint({ axis: randomUnit(rand), min: lo, max: hi });
    if (kind === 2) return ballConstraint({ maxAngle: rand() * 1.5, axis: randomUnit(rand) });
    if (kind === 3) return twistConstraint({ axis: randomUnit(rand), min: lo, max: hi });
    const axis = randomUnit(rand);
    return [
      ballConstraint({ maxAngle: rand(), axis }),
      twistConstraint({ axis, min: lo, max: hi }),
    ];
  });
}

// CCD converges slowly on targets far from the starting pose, so the budgets are generous. With
// the default 10 iterations, frame-to-frame use converges because each frame starts close.
describe.each([
  ['solveCCD', solveCCD, 1000],
  ['solveFABRIK', solveFABRIK, 200],
])('%s properties over %i seeded cases', (_name, solve, iterations) => {
  it('reaches reachable targets within tolerance and keeps bone lengths', () => {
    const rand = seededRandom(101);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, pose } = randomCase(rand);
      const target = positionsOf(skeleton, randomPose(rand, skeleton, chain, 3), chain).at(-1);
      const start = positionsOf(skeleton, pose, chain);
      const before = segmentLengths(start);

      const reached = solve(skeleton, pose, { chain, target, iterations });

      const after = positionsOf(skeleton, pose, chain);
      expect(reached, `case ${c}`).toBe(true);
      expect(distance(after.at(-1), target), `case ${c}`).toBeLessThan(1e-3 + 1e-5);
      segmentLengths(after).forEach((l, i) => expect(Math.abs(l - before[i])).toBeLessThan(1e-4));
      expect(distance(after[0], start[0]), 'the root stays put').toBeLessThan(1e-6);
    }
  });

  it('fully extends the chain toward unreachable targets', () => {
    const rand = seededRandom(202);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, pose } = randomCase(rand);
      const start = positionsOf(skeleton, pose, chain);
      const lengths = segmentLengths(start);
      const total = lengths.reduce((a, b) => a + b, 0);
      const dir = randomUnit(rand);
      const reach = total * (1.01 + rand() * 2);
      const target = start[0].map((x, i) => x + dir[i] * reach);

      expect(solve(skeleton, pose, { chain, target }), `case ${c}`).toBe(false);

      const after = positionsOf(skeleton, pose, chain);
      let along = 0;
      after.forEach((p, k) => {
        const offset = p.map((x, i) => x - after[0][i]);
        const projected = offset[0] * dir[0] + offset[1] * dir[1] + offset[2] * dir[2];
        const off = Math.hypot(...offset.map((x, i) => x - dir[i] * projected));
        expect(off, `case ${c} joint ${k} lies on the line`).toBeLessThan(1e-4);
        expect(projected - along, `case ${c} joint ${k} goes outward`).toBeGreaterThan(-1e-4);
        along = projected;
      });
      expect(Math.abs(along - total), `case ${c} tip at full reach`).toBeLessThan(1e-4);
    }
  });

  it('leaves the pose unchanged at weight 0', () => {
    const rand = seededRandom(303);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, pose } = randomCase(rand);
      const before = copyPose(pose);
      const target = randomUnit(rand).map((x) => x * rand() * 4);
      const constraints = randomConstraints(rand, chain.length);
      solve(skeleton, pose, { chain, target, constraints, weight: 0 });
      expect(copyPose(pose)).toEqual(before);
    }
  });

  it('never leaves a constrained bone outside its limits, and keeps bone lengths', () => {
    const rand = seededRandom(404);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, chain, pose } = randomCase(rand);
      const constraints = randomConstraints(rand, chain.length);
      const before = segmentLengths(positionsOf(skeleton, pose, chain));
      const target = randomUnit(rand).map((x) => x * rand() * 4);

      solve(skeleton, pose, { chain, target, constraints, iterations: 20 });

      chain.forEach((b, i) => {
        const bind = skeleton.bindRotations.subarray(b * 4, b * 4 + 4);
        const local = pose.rotations.subarray(b * 4, b * 4 + 4);
        for (const constraint of [constraints[i]].flat().filter(Boolean)) {
          expect(violation(constraint, bind, local), `case ${c} bone ${b}`).toBeLessThan(1e-4);
        }
      });
      const after = segmentLengths(positionsOf(skeleton, pose, chain));
      after.forEach((l, i) => expect(Math.abs(l - before[i])).toBeLessThan(1e-4));
    }
  });
});
