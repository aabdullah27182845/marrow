import { expect, it } from 'vitest';
import { createPose } from '@marrowjs/core';
import { createRetargeter } from '@marrowjs/anim';
import { steadyStateAllocations } from '../../../test-utils/gc.js';
import { seededRandom } from './helpers.js';
import { humanoid, randomPose, randomQuat, sameOrder } from './humanoid.js';

it('retargeting allocates nothing', { timeout: 60_000 }, () => {
  const rand = seededRandom(8);
  const source = humanoid({ restRotation: () => randomQuat(rand, 1) });
  const target = humanoid({ length: () => 0.6 + rand(), restRotation: () => randomQuat(rand, 1) });
  // Leave one bone unmapped so both paths run.
  const map = sameOrder(source, target);
  delete map.head;
  const retarget = createRetargeter(source, target, map);
  const poses = Array.from({ length: 4 }, () => randomPose(rand, source));
  const out = createPose(target);
  const run = () => {
    for (let i = 0; i < 50_000; i++) retarget.apply(poses[i & 3], out);
  };
  expect(steadyStateAllocations(run)).toEqual([]);
});
