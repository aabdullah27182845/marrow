import { bench, describe } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import { autoBoneMap, createRetargeter } from '@marrowjs/anim';
import { seededRandom } from './helpers.js';
import { randomQuat } from './humanoid.js';

const BONES = 60;
const rand = seededRandom(6);

/** A chain of `BONES` bones with random rest rotations and bone lengths. */
function chain(prefix) {
  const names = Array.from({ length: BONES }, (_, i) => `${prefix}${i}`);
  return createSkeleton({
    names,
    parents: names.map((_, i) => i - 1),
    bindTranslations: names.flatMap(() => [0, 0.5 + rand(), 0]),
    bindRotations: names.flatMap(() => randomQuat(rand, 0.5)),
  });
}

const source = chain('a');
const target = chain('b');
const map = Object.fromEntries(source.names.map((n, i) => [n, target.names[i]]));
const retarget = createRetargeter(source, target, map);
const sourcePose = createPose(source);
const targetPose = createPose(target);
for (let i = 0; i < BONES; i++) sourcePose.rotations.set(randomQuat(rand), i * 4);

describe(`${BONES}-bone skeleton`, () => {
  bench('retarget.apply', () => {
    retarget.apply(sourcePose, targetPose);
  });
  bench('autoBoneMap (not per frame)', () => {
    autoBoneMap(source, target);
  });
});
