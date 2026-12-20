import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import { createBlendTree1D, createClip, createStateMachine } from '@marrowjs/anim';

const skeleton = createSkeleton({
  names: ['a', 'b'],
  parents: [-1, 0],
  bindTranslations: [0, 0, 0, 0, 1, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
});

// Each clip holds bone `a` at its own x, so the output x reveals the cross-fade weights.
const holdAt = (x, duration = 1) =>
  createClip({
    tracks: [{ bone: 'a', path: 'translation', times: [0, duration], values: [x, 0, 0, x, 0, 0] }],
  });
const idle = holdAt(0);
const walk = holdAt(1);
const wave = holdAt(10);

function run(machine, steps, dt, params = {}) {
  const out = createPose(skeleton);
  const xs = [];
  for (let i = 0; i < steps; i++)
    xs.push(machine.update(dt, params, skeleton, out).translations[0]);
  return xs;
}

describe('createStateMachine', () => {
  it('starts in the default state, or the first one', () => {
    const states = { idle: { motion: idle }, walk: { motion: walk } };
    expect(createStateMachine({ states }).state).toBe('idle');
    const machine = createStateMachine({ states, defaultState: 'walk' });
    expect(machine.state).toBe('walk');
    expect(run(machine, 1, 0.1)).toEqual([1]);
    expect(machine.fadeWeight).toBe(1);
    expect(machine.previousState).toBe(null);
  });

  it('cross-fades with weights rising linearly over the duration', () => {
    const machine = createStateMachine({
      states: { idle: { motion: idle }, walk: { motion: walk } },
      transitions: [{ from: 'idle', to: 'walk', condition: (p) => p.go, duration: 0.4 }],
    });
    const out = createPose(skeleton);
    const params = { go: false };
    machine.update(0.1, params, skeleton, out);
    expect(machine.state).toBe('idle');

    params.go = true;
    const weights = [];
    const xs = [];
    for (let i = 0; i < 5; i++) {
      xs.push(machine.update(0.1, params, skeleton, out).translations[0]);
      weights.push(machine.fadeWeight);
      if (i === 1) expect(machine.previousState).toBe('idle');
    }
    expect(machine.state).toBe('walk');
    [0, 0.25, 0.5, 0.75, 1].forEach((w, i) => {
      expect(weights[i]).toBeCloseTo(w, 9);
      expect(xs[i]).toBeCloseTo(w, 6);
    });
    expect(machine.previousState).toBe(null);
  });

  it('waits for exitTime, measured in cycles of the source state', () => {
    const machine = createStateMachine({
      states: { wave: { motion: wave, loop: false }, idle: { motion: idle } },
      transitions: [{ from: 'wave', to: 'idle', exitTime: 1, duration: 0 }],
    });
    expect(run(machine, 5, 0.25)).toEqual([10, 10, 10, 0, 0]);
    expect(machine.state).toBe('idle');
  });

  it('checks exitTime against a playback speed and a longer clip', () => {
    const machine = createStateMachine({
      states: { wave: { motion: holdAt(10, 2), speed: 2 }, idle: { motion: idle } },
      transitions: [{ from: 'wave', to: 'idle', exitTime: 0.5, duration: 0 }],
    });
    expect(run(machine, 3, 0.25)).toEqual([10, 0, 0]);
  });

  it('fires "*" transitions from any other state, first match wins', () => {
    const machine = createStateMachine({
      states: { idle: { motion: idle }, walk: { motion: walk }, wave: { motion: wave } },
      transitions: [
        { from: '*', to: 'wave', condition: (p) => p.wave, duration: 0 },
        { from: 'idle', to: 'walk', condition: () => true, duration: 0 },
      ],
    });
    expect(run(machine, 2, 0.1, { wave: false })).toEqual([1, 1]);
    expect(run(machine, 2, 0.1, { wave: true })).toEqual([10, 10]);
    expect(machine.state).toBe('wave');
    expect(machine.time).toBeCloseTo(0.1, 9);
  });

  it('freezes the blended pose when a fade is interrupted', () => {
    const machine = createStateMachine({
      states: { idle: { motion: idle }, walk: { motion: walk }, wave: { motion: wave } },
      transitions: [
        { from: 'idle', to: 'walk', condition: () => true, duration: 1 },
        { from: 'walk', to: 'wave', condition: (p) => p.wave, duration: 1 },
      ],
    });
    const params = { wave: false };
    const out = createPose(skeleton);
    for (let i = 0; i < 3; i++) machine.update(0.25, params, skeleton, out);
    expect(out.translations[0]).toBeCloseTo(0.5, 6);
    params.wave = true;
    machine.update(0.25, params, skeleton, out);
    expect(machine.state).toBe('wave');
    expect(machine.previousState).toBe(null);
    expect(out.translations[0]).toBeCloseTo(0.75, 6); // the frozen walk-in at the moment it fired
    machine.update(0.5, params, skeleton, out);
    expect(out.translations[0]).toBeCloseTo(0.75 + (10 - 0.75) * 0.5, 5);
  });

  it('drives blend tree states from params and advances synced trees in cycles', () => {
    const ramp = (d) =>
      createClip({
        tracks: [{ bone: 'a', path: 'translation', times: [0, d], values: [0, 0, 0, d, 0, 0] }],
      });
    const tree = createBlendTree1D({ clips: [ramp(1), ramp(2)], thresholds: [0, 1], sync: true });
    const machine = createStateMachine({ states: { move: { motion: tree, param: 'speed' } } });
    const out = createPose(skeleton);
    machine.update(0.5, { speed: 0 }, skeleton, out);
    expect(machine.time).toBeCloseTo(0.5, 9);
    expect(out.translations[0]).toBeCloseTo(0.5, 6);
    machine.update(0.5, { speed: 1 }, skeleton, out);
    expect(machine.time).toBeCloseTo(0.75, 9);
    expect(out.translations[0]).toBeCloseTo(1.5, 6);
    machine.update(0.5, {}, skeleton, out); // a missing param reads as 0
    expect(machine.time).toBeCloseTo(1.25, 9);
  });

  it('measures exitTime on unsynced trees by their blended duration', () => {
    const tree = createBlendTree1D({ clips: [holdAt(1, 1), holdAt(2, 3)], thresholds: [0, 1] });
    const machine = createStateMachine({
      states: { move: { motion: tree, param: 'speed' }, idle: { motion: idle } },
      transitions: [{ from: 'move', to: 'idle', exitTime: 1, duration: 0 }],
    });
    expect(run(machine, 4, 0.5, { speed: 0.5 })).toEqual([1.5, 1.5, 1.5, 0]);
  });

  it('writes a full pose, starting from the bind pose', () => {
    const machine = createStateMachine({ states: { walk: { motion: walk } } });
    const out = createPose(skeleton);
    out.translations.fill(5);
    machine.update(0.1, {}, skeleton, out);
    expect(Array.from(out.translations)).toEqual([1, 0, 0, 0, 1, 0]);
  });

  it('resets to a state', () => {
    const machine = createStateMachine({
      states: { idle: { motion: idle }, walk: { motion: walk } },
      transitions: [{ from: 'idle', to: 'walk', condition: () => true }],
    });
    run(machine, 2, 0.1);
    machine.reset();
    expect(machine.state).toBe('idle');
    expect(machine.time).toBe(0);
    machine.reset('walk');
    expect(machine.state).toBe('walk');
    expect(() => machine.reset('run')).toThrow(/unknown state "run"/);
  });

  it('rejects bad definitions', () => {
    const tree = createBlendTree1D({ clips: [idle], thresholds: [0] });
    const make = (states, transitions, defaultState) => () =>
      createStateMachine({ states, transitions, defaultState });
    const ok = { idle: { motion: idle } };
    expect(make(null)).toThrow(/states must be an object/);
    expect(make({})).toThrow(/must not be empty/);
    expect(make({ idle: {} })).toThrow(/clip or a blend tree/);
    expect(make({ idle: { motion: tree } })).toThrow(/needs a param/);
    expect(make({ idle: { motion: idle, speed: NaN } })).toThrow(/speed/);
    expect(make(ok, {})).toThrow(/transitions must be an array/);
    expect(make(ok, [{ from: 'run', to: 'idle', exitTime: 1 }])).toThrow(/unknown state "run"/);
    expect(make(ok, [{ from: '*', to: 'idle' }])).toThrow(/condition, an exitTime/);
    expect(make(ok, [{ from: '*', to: 'idle', condition: true }])).toThrow(/function/);
    expect(make(ok, [{ from: '*', to: 'idle', exitTime: 1, duration: -1 }])).toThrow(/duration/);
    expect(make(ok, [{ from: '*', to: 'idle', exitTime: -1 }])).toThrow(/exitTime/);
    expect(make(ok, [], 'run')).toThrow(/defaultState names an unknown state/);
  });
});
