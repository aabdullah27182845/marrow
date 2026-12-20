import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import {
  addPoses,
  applyMask,
  blendPoses,
  createBlendTree1D,
  createClip,
  createMask,
  createStateMachine,
  subtractPoses,
} from '@marrowjs/anim';
import { steadyStateAllocations } from '../../../test-utils/gc.js';
import { seededRandom } from './helpers.js';

// Fractional arguments come from an array that also held a non-number, so V8 stores them as
// existing heap numbers. Reading them from a plain number array would make the test itself box
// a new number on every call (see sample-alloc.test.js).
function amounts(...values) {
  const list = [...values, 'not a number'];
  list.pop();
  return list;
}

const rand = seededRandom(21);
const names = Array.from({ length: 20 }, (_, i) => `bone${i}`);
const skeleton = createSkeleton({
  names,
  parents: names.map((_, i) => (i === 0 ? -1 : (i - 1) >> 1)),
  bindTranslations: names.flatMap(() => [0, 1, 0]),
  bindRotations: names.flatMap(() => [0, 0, 0, 1]),
});

function wobble(duration) {
  const times = [0, duration / 3, (2 * duration) / 3, duration];
  const rotation = () => {
    const q = [rand() - 0.5, rand() - 0.5, rand() - 0.5, 1];
    const len = Math.hypot(...q);
    return q.map((c) => c / len);
  };
  return createClip({
    tracks: names.flatMap((bone) => [
      { bone, path: 'rotation', times, values: times.flatMap(rotation) },
      { bone, path: 'translation', times, values: times.flatMap(() => [rand(), 1, rand()]) },
    ]),
  });
}

describe('blending allocates nothing', { timeout: 60_000 }, () => {
  const a = createPose(skeleton);
  const b = createPose(skeleton);
  const out = createPose(skeleton);
  const ts = amounts(0.1, 0.35, 0.5, 0.8);
  const mask = createMask(skeleton, ['bone2'], { weight: 0.5 });

  it('blendPoses, addPoses, subtractPoses and applyMask', () => {
    const run = () => {
      for (let i = 0; i < 20_000; i++) {
        const t = ts[i & 3];
        blendPoses(a, b, t, out);
        subtractPoses(out, a, b);
        addPoses(a, b, t, out);
        applyMask(out, a, mask);
      }
    };
    expect(steadyStateAllocations(run)).toEqual([]);
  });

  it('a blend tree with sync', () => {
    const tree = createBlendTree1D({
      clips: [wobble(1), wobble(0.6), wobble(0.4)],
      thresholds: [0, 1.5, 4],
      sync: true,
    });
    const params = amounts(0.4, 1.7, 3.1, 5);
    const run = () => {
      for (let i = 0; i < 10_000; i++) tree.evaluate(params[i & 3], ts[i & 3], skeleton, out);
    };
    expect(steadyStateAllocations(run)).toEqual([]);
  });

  it('a state machine fading between clip and tree states', () => {
    const tree = createBlendTree1D({
      clips: [wobble(1), wobble(0.6)],
      thresholds: [0, 2],
      sync: true,
    });
    const machine = createStateMachine({
      states: {
        idle: { motion: wobble(2) },
        move: { motion: tree, param: 'speed' },
        wave: { motion: wobble(1.5), loop: false },
      },
      transitions: [
        { from: 'idle', to: 'move', condition: (p) => p.speed > 0.5, duration: 0.3 },
        { from: 'move', to: 'idle', condition: (p) => p.speed <= 0.5, duration: 0.3 },
        { from: '*', to: 'wave', condition: (p) => p.wave, duration: 0.2 },
        { from: 'wave', to: 'idle', exitTime: 1, duration: 0.4 },
      ],
    });
    // Each parameter set is held for a while so fades start, finish and get interrupted.
    const settings = [
      { speed: 0, wave: false },
      { speed: 1.2, wave: false },
      { speed: 1.9, wave: true },
      { speed: 0.2, wave: false },
    ];
    const dts = amounts(1 / 60, 1 / 30, 1 / 90, 1 / 45);
    const run = () => {
      for (let i = 0; i < 10_000; i++) {
        machine.update(dts[i & 3], settings[(i >> 5) & 3], skeleton, out);
      }
    };
    expect(steadyStateAllocations(run)).toEqual([]);
  });
});
