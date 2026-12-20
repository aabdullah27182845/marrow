import { expect, it } from 'vitest';
import { createThreeSkeleton, createThreeSkeletonBridge, syncToThree } from '@marrowjs/three';
import { steadyStateAllocations } from '../../../test-utils/gc.js';
import { randomPose, randomSkeleton, seededRandom } from './helpers.js';

it('applyPose, readPose and syncToThree allocate nothing', { timeout: 60_000 }, () => {
  const rand = seededRandom(13);
  const skeleton = randomSkeleton(rand, 30);
  const threeSkeleton = createThreeSkeleton(skeleton);
  const bridge = createThreeSkeletonBridge(threeSkeleton);
  const poses = [randomPose(rand, skeleton), randomPose(rand, skeleton)];
  const run = () => {
    for (let i = 0; i < 5_000; i++) {
      syncToThree(skeleton, poses[i & 1], threeSkeleton);
      bridge.readPose();
      bridge.applyPose(poses[(i + 1) & 1]);
    }
  };
  expect(steadyStateAllocations(run)).toEqual([]);
});
