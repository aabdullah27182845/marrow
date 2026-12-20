import { createPose, resetToBind } from '@marrowjs/core';
import {
  applyMask,
  blendPoses,
  createBlendTree1D,
  createMask,
  createStateMachine,
  sampleClip,
} from '@marrowjs/anim';

export const DEMOS = [
  { id: 'two-clip', label: 'Two clips' },
  { id: 'tree', label: 'Blend tree' },
  { id: 'machine', label: 'State machine' },
];

/** Speeds (in metres per second) where the blend tree plays each clip on its own. */
export const TREE_THRESHOLDS = [0, 1.4, 3.6];
export const MAX_SPEED = 4.5;

/**
 * @typedef {object} BlendSettings
 * @property {'two-clip' | 'tree' | 'machine'} demo
 * @property {string} clipA Two clips: a key of the clips object.
 * @property {string} clipB
 * @property {number} weight Two clips: 0 plays A, 1 plays B.
 * @property {boolean} upperBodyOnly Two clips: mask B to the spine and above.
 * @property {number} speed Blend tree and state machine parameter.
 * @property {number} waveRequests State machine: increase it to request the one-shot wave, which
 *   plays the next time the figure stands idle.
 */

/**
 * Wires the blending demos to one skeleton and its clips. Every frame `update` advances the
 * active demo and writes a full pose; nothing is allocated per frame.
 * @param {ReturnType<typeof import('@marrowjs/core').createSkeleton>} skeleton
 * @param {Record<string, ReturnType<typeof import('@marrowjs/anim').createClip>>} clips Needs
 *   `idle`, `walk`, `run` and `wave`.
 * @param {ReturnType<typeof createPose>} pose Written by `update`.
 */
export function createBlendDemo(skeleton, clips, pose) {
  const other = createPose(skeleton);
  const upperBody = createMask(skeleton, ['spine']);
  const tree = createBlendTree1D({
    clips: [clips.idle, clips.walk, clips.run],
    thresholds: TREE_THRESHOLDS,
    sync: true,
  });
  const machine = createStateMachine({
    states: {
      idle: { motion: clips.idle },
      move: { motion: tree, param: 'speed' },
      wave: { motion: clips.wave, loop: false },
    },
    transitions: [
      { from: 'idle', to: 'move', condition: (p) => p.speed > 0.1, duration: 0.3 },
      { from: 'move', to: 'idle', condition: (p) => p.speed <= 0.1, duration: 0.4 },
      { from: 'idle', to: 'wave', condition: (p) => p.wave, duration: 0.25 },
      { from: 'wave', to: 'idle', exitTime: 1, duration: 0.4 },
    ],
  });
  const params = { speed: 0, wave: false };
  let time = 0;
  let phase = 0;
  let waveRequests = 0;

  /**
   * @param {BlendSettings} settings
   * @param {number} dt Seconds since the last frame.
   */
  function update(settings, dt) {
    time += dt;
    if (settings.demo === 'machine') {
      params.speed = settings.speed;
      if (settings.waveRequests > waveRequests) params.wave = true;
      waveRequests = settings.waveRequests;
      machine.update(dt, params, skeleton, pose);
      if (machine.state === 'wave') params.wave = false;
      return;
    }
    resetToBind(skeleton, pose);
    if (settings.demo === 'tree') {
      phase += dt / tree.duration(settings.speed);
      tree.evaluate(settings.speed, phase, skeleton, pose);
      return;
    }
    resetToBind(skeleton, other);
    sampleClip(clips[settings.clipA], skeleton, time, pose);
    sampleClip(clips[settings.clipB], skeleton, time, other);
    if (settings.upperBodyOnly) {
      // Keep A below the spine: B only reaches the bones the mask selects.
      applyMask(other, pose, upperBody);
    }
    blendPoses(pose, other, settings.weight, pose);
  }

  return { update, machine, tree };
}
