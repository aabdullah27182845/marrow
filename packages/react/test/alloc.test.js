import { expect, it } from 'vitest';
import { createElement } from 'react';
import { createPose, createSkeleton } from '@marrowjs/core';
import { createAnimationClock, useIK } from '@marrowjs/react';
import { steadyStateAllocations } from '../../../test-utils/gc.js';
import { probe, render } from './render.js';

const chain = createSkeleton({
  names: ['a', 'b', 'c', 'd'],
  parents: [-1, 0, 1, 2],
  bindTranslations: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
});

it('stepping a clock and solving IK allocate nothing', { timeout: 60_000 }, () => {
  const clock = createAnimationClock();
  const sum = new Float64Array(1);
  clock.subscribe((c) => {
    sum[0] += c.delta;
  });
  // Fractions read from a generic array are already boxed, so passing them allocates nothing.
  const steps = [1 / 60, 1 / 30, 'generic'];
  steps.pop();

  const options = { solver: 'fabrik', skeleton: chain, chain: ['a', 'b', 'c', 'd'] };
  const { Probe, seen } = probe(() => useIK(options));
  render(createElement(Probe));
  const { targetRef, solve } = seen[0];
  const pose = createPose(chain);
  const target = targetRef.current;

  const run = () => {
    for (let i = 0; i < 20_000; i++) {
      clock.step(steps[i & 1]);
      target[0] = (i & 7) * 0.2;
      target[1] = 1.5;
      solve(pose);
    }
  };
  expect(steadyStateAllocations(run)).toEqual([]);
  expect(sum[0]).toBeGreaterThan(0);
});
