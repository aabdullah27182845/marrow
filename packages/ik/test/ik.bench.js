import { bench, describe } from 'vitest';
import { solveCCD, solveFABRIK, solveLookAt, solveTwoBone } from '@marrowjs/ik';
import { randomChainSkeleton, randomPose, seededRandom } from './helpers.js';

// Each call solves from the same starting pose toward a target that moves along a circle, so
// iterative solvers do comparable work every time instead of converging once and idling.
for (const links of [3, 20]) {
  const rand = seededRandom(links);
  const { skeleton, chain } = randomChainSkeleton(rand, links);
  const start = randomPose(rand, skeleton, chain, 0.5);
  const pose = randomPose(rand, skeleton, chain, 0.5);
  const target = new Float64Array(3);
  let step = 0;
  const reset = () => {
    pose.rotations.set(start.rotations);
    step++;
    target[0] = Math.cos(step * 0.1) * links * 0.4;
    target[1] = 0.5;
    target[2] = Math.sin(step * 0.1) * links * 0.4;
  };
  const chainOptions = { chain, target, iterations: 10 };

  describe(`${links}-bone chain`, () => {
    bench('solveCCD (10 iterations)', () => {
      reset();
      solveCCD(skeleton, pose, chainOptions);
    });
    bench('solveFABRIK (10 iterations)', () => {
      reset();
      solveFABRIK(skeleton, pose, chainOptions);
    });
    bench('solveTwoBone', () => {
      reset();
      solveTwoBone(skeleton, pose, { root: chain[0], mid: chain[1], tip: chain[2], target });
    });
    bench('solveLookAt', () => {
      reset();
      solveLookAt(skeleton, pose, { bone: chain[links - 1], target });
    });
  });
}
