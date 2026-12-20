import { bench, describe } from 'vitest';
import { computeSkinMatrices, computeWorld, createPose } from '@marrowjs/core';
import { makeTreeSkeleton } from './fixtures.js';

for (const bones of [100, 10_000]) {
  const skeleton = makeTreeSkeleton(bones, 1);
  const pose = createPose(skeleton);
  const world = new Float32Array(16 * bones);
  const skin = new Float32Array(16 * bones);

  describe(`${bones.toLocaleString('en-US')} bones`, () => {
    bench('computeWorld', () => {
      computeWorld(skeleton, pose, world);
    });

    bench('computeWorld + computeSkinMatrices', () => {
      computeWorld(skeleton, pose, world);
      computeSkinMatrices(skeleton, world, skin);
    });
  });
}
