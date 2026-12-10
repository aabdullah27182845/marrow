import { GCProfiler } from 'node:v8';
import { expect, it } from 'vitest';
import { createPose, createSkeleton } from '@marrow/core';
import { createClip, sampleClip } from '@marrow/anim';
import { seededRandom } from './helpers.js';

// See packages/core/test/fk-alloc.test.js: zero collections over a long burst of calls shows
// the hot path does not allocate.
//
// V8 boxes a fractional number into a heap object when passing it to a call that is not
// inlined, so a fractional `time` argument would make the test itself allocate. Sampling at
// whole seconds avoids that, and keyframes at fractional times keep every interpolation path
// in play.
it('sampleClip does not allocate', () => {
  const skeleton = createSkeleton({
    names: ['a', 'b'],
    parents: [-1, 0],
    bindTranslations: [0, 0, 0, 0, 1, 0],
    bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
  });
  const rand = seededRandom(11);
  const keys = 400;
  const times = Array.from({ length: keys }, (_, k) => k * 2.5 + 0.25 + rand());
  const vec = (n) => Array.from({ length: n }, () => rand());
  const quats = (n) =>
    Array.from({ length: n }, () => {
      const q = vec(4);
      const len = Math.hypot(...q);
      return q.map((c) => c / len);
    }).flat();
  const clip = createClip({
    tracks: [
      { bone: 'a', path: 'rotation', times, values: quats(keys) },
      { bone: 'a', path: 'translation', times, values: vec(keys * 3) },
      { bone: 'b', path: 'translation', interpolation: 'step', times, values: vec(keys * 3) },
      { bone: 'b', path: 'scale', interpolation: 'cubic', times, values: vec(keys * 9) },
      { bone: 'b', path: 'rotation', interpolation: 'cubic', times, values: quats(keys * 3) },
    ],
  });
  const pose = createPose(skeleton);
  const options = { loop: true };
  const run = (iterations) => {
    for (let i = 0; i < iterations; i++) sampleClip(clip, skeleton, i % 1200, pose, options);
  };
  run(2000);
  const profiler = new GCProfiler();
  profiler.start();
  run(500_000);
  expect(profiler.stop().statistics.length).toBe(0);
});
