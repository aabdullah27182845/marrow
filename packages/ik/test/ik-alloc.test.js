import { expect, it } from 'vitest';
import {
  ballConstraint,
  hingeConstraint,
  solveCCD,
  solveFABRIK,
  solveLookAt,
  solveTwoBone,
  twistConstraint,
} from '@marrowjs/ik';
import { steadyStateAllocations } from '../../../test-utils/gc.js';
import { randomChainSkeleton, randomPose, seededRandom } from './helpers.js';

// See packages/core/test/fk-alloc.test.js. Each call aims at the next of eight targets so every
// solve does real work. The options are built up front because the test loop may run
// unoptimized, and unoptimized code allocates for every fractional number it handles.
const rand = seededRandom(7);
const { skeleton, chain } = randomChainSkeleton(rand, 20, true);
const pose = randomPose(rand, skeleton, chain, 0.5);
const constraints = chain.map((_, i) =>
  i % 3 === 0
    ? hingeConstraint({ axis: [1, 0, 0], min: -1, max: 1 })
    : i % 3 === 1
      ? [ballConstraint({ maxAngle: 0.8 }), twistConstraint({ min: -0.3, max: 0.3 })]
      : null,
);
const targets = Array.from({ length: 8 }, (_, k) => [
  Math.sin(k * 0.8) * 3,
  Math.cos(k * 1.3) * 3,
  Math.sin(k * 2.1) * 2,
]);
const variants = (make) => targets.map((target) => make(target));

const solvers = [
  [
    'solveCCD',
    solveCCD,
    variants((target) => ({ chain, target, constraints, iterations: 4, weight: 0.8 })),
    3_000,
  ],
  [
    'solveFABRIK',
    solveFABRIK,
    variants((target) => ({ chain, target, constraints, iterations: 4, weight: 0.8 })),
    3_000,
  ],
  [
    'solveTwoBone',
    solveTwoBone,
    variants((target) => ({
      root: chain[0],
      mid: chain[1],
      tip: chain[2],
      target,
      pole: [0, 1, 1],
      weight: 0.8,
    })),
    30_000,
  ],
  [
    'solveLookAt',
    solveLookAt,
    variants((target) => ({ bone: chain[5], target, maxAngle: 1, weight: 0.8 })),
    30_000,
  ],
];

it.each(solvers)('%s does not allocate', { timeout: 60_000 }, (_name, solve, options, calls) => {
  const run = () => {
    for (let i = 0; i < calls; i++) solve(skeleton, pose, options[i & 7]);
  };
  expect(steadyStateAllocations(run)).toEqual([]);
});
