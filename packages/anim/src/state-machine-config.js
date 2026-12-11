// @ts-check
import { treeInternals } from './blend-tree.js';

/** @typedef {import('./clip.js').Clip} Clip */
/** @typedef {import('./blend-tree.js').BlendTree1D} BlendTree1D */

/**
 * @typedef {object} StateInput
 * @property {Clip | BlendTree1D} motion
 * @property {string} [param] For a blend tree, the name of the parameter that drives it.
 * @property {number} [speed=1] Playback rate.
 * @property {boolean} [loop=true] For a clip: whether it loops or holds its last frame.
 */

/**
 * @typedef {object} TransitionInput
 * @property {string} from A state name, or `'*'` for any state other than `to`.
 * @property {string} to
 * @property {(params: Record<string, any>) => boolean} [condition]
 * @property {number} [duration=0.25] Cross-fade length in seconds. 0 switches instantly.
 * @property {number} [exitTime] Only fire once the source state has played this many cycles
 *   (its time divided by its duration), for example 1 to wait for a clip to finish.
 */

/** Sentinel transition source meaning any state. */
export const ANY = -1;

/**
 * Validates a state machine definition and lays it out in typed arrays.
 * @param {{ states: Record<string, StateInput>, transitions?: TransitionInput[], defaultState?: string }} definition
 */
export function parseStateMachine({ states, transitions = [], defaultState }) {
  const where = 'createStateMachine';
  if (states === null || typeof states !== 'object') {
    throw new Error(`${where}: states must be an object of named states`);
  }
  const names = Object.keys(states);
  if (names.length === 0) throw new Error(`${where}: states must not be empty`);
  const indexOf = (name, field) => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`${where}: ${field} names an unknown state "${name}"`);
    return i;
  };

  const n = names.length;
  const motions = [];
  const params = [];
  const trees = [];
  const speeds = new Float64Array(n);
  const loops = new Uint8Array(n);
  names.forEach((name, i) => {
    const { motion, param, speed = 1, loop = true } = states[name] ?? {};
    const tree = motion ? treeInternals.get(motion) : undefined;
    const isClip = !!motion && Array.isArray(motion.tracks) && typeof motion.duration === 'number';
    if (!tree && !isClip) {
      throw new Error(`${where}: states.${name}.motion must be a clip or a blend tree`);
    }
    if (tree && (typeof param !== 'string' || param.length === 0)) {
      throw new Error(`${where}: states.${name} plays a blend tree, so it needs a param name`);
    }
    if (!Number.isFinite(speed)) throw new Error(`${where}: states.${name}.speed must be finite`);
    motions.push(motion);
    params.push(tree ? param : '');
    trees.push(tree ?? null);
    speeds[i] = speed;
    loops[i] = loop ? 1 : 0;
  });

  if (!Array.isArray(transitions)) throw new Error(`${where}: transitions must be an array`);
  const t = transitions.length;
  const from = new Int32Array(t);
  const to = new Int32Array(t);
  const durations = new Float64Array(t);
  const exitTimes = new Float64Array(t);
  const conditions = [];
  transitions.forEach((transition, i) => {
    const field = `transitions[${i}]`;
    const { condition, duration = 0.25, exitTime } = transition;
    from[i] = transition.from === '*' ? ANY : indexOf(transition.from, `${field}.from`);
    to[i] = indexOf(transition.to, `${field}.to`);
    if (condition !== undefined && typeof condition !== 'function') {
      throw new Error(`${where}: ${field}.condition must be a function`);
    }
    if (condition === undefined && exitTime === undefined) {
      throw new Error(`${where}: ${field} needs a condition, an exitTime or both`);
    }
    if (!(duration >= 0) || !Number.isFinite(duration)) {
      throw new Error(`${where}: ${field}.duration must be a finite number >= 0`);
    }
    if (exitTime !== undefined && (!(exitTime >= 0) || !Number.isFinite(exitTime))) {
      throw new Error(`${where}: ${field}.exitTime must be a finite number >= 0`);
    }
    durations[i] = duration;
    exitTimes[i] = exitTime ?? -1;
    conditions.push(condition ?? null);
  });

  const initial = defaultState === undefined ? 0 : indexOf(defaultState, 'defaultState');
  return {
    names,
    motions,
    params,
    trees,
    speeds,
    loops,
    from,
    to,
    durations,
    exitTimes,
    conditions,
    initial,
  };
}
