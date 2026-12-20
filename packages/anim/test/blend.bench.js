import { bench, describe } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import {
  addPoses,
  blendPoses,
  createBlendTree1D,
  createClip,
  createStateMachine,
} from '@marrowjs/anim';
import { seededRandom } from './helpers.js';

const BONES = 60;
const rand = seededRandom(4);
const names = Array.from({ length: BONES }, (_, i) => `bone${i}`);
const skeleton = createSkeleton({
  names,
  parents: names.map((_, i) => i - 1),
  bindTranslations: names.flatMap(() => [0, 1, 0]),
  bindRotations: names.flatMap(() => [0, 0, 0, 1]),
});

function cycle(duration) {
  const times = Array.from({ length: 16 }, (_, k) => (k / 15) * duration);
  const rotation = () => {
    const q = [rand() - 0.5, rand() - 0.5, rand() - 0.5, 2];
    const len = Math.hypot(...q);
    return q.map((c) => c / len);
  };
  return createClip({
    tracks: names.map((bone) => ({
      bone,
      path: 'rotation',
      times,
      values: times.flatMap(rotation),
    })),
  });
}

const a = createPose(skeleton);
const b = createPose(skeleton);
const out = createPose(skeleton);
const tree = createBlendTree1D({ clips: [cycle(1), cycle(0.6)], thresholds: [0, 1], sync: true });
const machine = createStateMachine({
  states: { idle: { motion: cycle(2) }, move: { motion: tree, param: 'speed' } },
  transitions: [
    { from: 'idle', to: 'move', condition: (p) => p.speed > 0, duration: 0.3 },
    { from: 'move', to: 'idle', condition: (p) => p.speed === 0, duration: 0.3 },
  ],
});
const fading = { speed: 0.5 };
let frame = 0;

describe(`${BONES}-bone skeleton`, () => {
  bench('blendPoses', () => {
    blendPoses(a, b, 0.4, out);
  });
  bench('addPoses', () => {
    addPoses(a, b, 0.4, out);
  });
  bench('blend tree: sample two clips and blend', () => {
    tree.evaluate(0.5, 0.3, skeleton, out);
  });
  bench('state machine update, mid cross-fade', () => {
    // Flip states every 10 frames of 1/60 s, so most updates sample two states and blend.
    fading.speed = (frame++ / 10) & 1 ? 0.5 : 0;
    machine.update(1 / 60, fading, skeleton, out);
  });
});
