import { GCProfiler } from 'node:v8';
import { describe, expect, it } from 'vitest';
import { computeSkinMatrices, computeWorld, createPose } from '@marrow/core';
import { makeTreeSkeleton } from './fixtures.js';

// V8 only collects garbage when allocation fills the young generation. Running the hot path
// long enough to allocate many megabytes if it allocated anything at all, and observing zero
// collections, shows it is allocation-free.
function countCollections(fn, iterations) {
  for (let i = 0; i < 1000; i++) fn();
  const profiler = new GCProfiler();
  profiler.start();
  for (let i = 0; i < iterations; i++) fn();
  return profiler.stop().statistics.length;
}

describe('hot paths do not allocate', () => {
  for (const [bones, iterations] of [
    [4, 500_000],
    [200, 10_000],
  ]) {
    const skeleton = makeTreeSkeleton(bones, 5);
    const pose = createPose(skeleton);
    const world = new Float32Array(16 * bones);
    const skin = new Float32Array(16 * bones);

    it(`computeWorld with ${bones} bones`, () => {
      expect(countCollections(() => computeWorld(skeleton, pose, world), iterations)).toBe(0);
    });

    it(`computeSkinMatrices with ${bones} bones`, () => {
      computeWorld(skeleton, pose, world);
      expect(countCollections(() => computeSkinMatrices(skeleton, world, skin), iterations)).toBe(
        0,
      );
    });
  }
});
