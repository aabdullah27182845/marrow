import { describe, expect, it } from 'vitest';
import { computeSkinMatrices, computeWorld, createPose } from '@marrowjs/core';
import { steadyStateAllocations } from '../../../test-utils/gc.js';
import { makeTreeSkeleton } from './fixtures.js';

// Running the hot path long enough to allocate many megabytes if it allocated anything at all,
// and observing zero collections, shows it is allocation-free.
function collectionsOver(fn, iterations) {
  return steadyStateAllocations(() => {
    for (let i = 0; i < iterations; i++) fn();
  });
}

describe('hot paths do not allocate', { timeout: 60_000 }, () => {
  for (const [bones, iterations] of [
    [4, 500_000],
    [200, 10_000],
  ]) {
    const skeleton = makeTreeSkeleton(bones, 5);
    const pose = createPose(skeleton);
    const world = new Float32Array(16 * bones);
    const skin = new Float32Array(16 * bones);

    it(`computeWorld with ${bones} bones`, () => {
      expect(collectionsOver(() => computeWorld(skeleton, pose, world), iterations)).toEqual([]);
    });

    it(`computeSkinMatrices with ${bones} bones`, () => {
      computeWorld(skeleton, pose, world);
      expect(collectionsOver(() => computeSkinMatrices(skeleton, world, skin), iterations)).toEqual(
        [],
      );
    });
  }
});
