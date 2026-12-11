// @ts-check
import { amount, blendBone } from './bone-blend.js';
import { TREE_DURATION, TREE_PARAM, TREE_TIME } from './blend-tree.js';
import { clock, sampleClipAtClock } from './sample-clip.js';
import { ANY, parseStateMachine } from './state-machine-config.js';

/** @typedef {import('./blend.js').PoseLike} PoseLike */
/** @typedef {import('./state-machine-config.js').StateInput} StateInput */
/** @typedef {import('./state-machine-config.js').TransitionInput} TransitionInput */
/**
 * @typedef {{ boneCount: number, indexOf(name: string): number, bindTranslations: Float32Array,
 *   bindRotations: Float32Array, bindScales: Float32Array }} SkeletonLike
 */

const DT = 0;
const TIME = 1; // Time of the current state: seconds, or cycles for a synced blend tree.
const SOURCE_TIME = 2;
const ELAPSED = 3;
const FADE = 4;
const NONE = -1;
const FROZEN = -2;

/**
 * Creates an animation state machine. Each state plays a clip or a 1D blend tree. On every
 * `update`, the first transition whose source matches, whose `exitTime` has passed and whose
 * `condition(params)` holds starts a cross-fade into its target state, which starts from time 0.
 * Transitions out of the target are checked during a fade too; one that fires freezes the
 * current blended pose and fades from it.
 * @param {{ states: Record<string, StateInput>, transitions?: TransitionInput[], defaultState?: string }} definition
 *   `defaultState` defaults to the first state.
 */
export function createStateMachine(definition) {
  const def = parseStateMachine(definition);
  const st = new Float64Array(5);
  let current = def.initial;
  let source = NONE;
  /** @type {SkeletonLike | null} */
  let poseSkeleton = null;
  /** @type {PoseLike} */
  let sourcePose;
  /** @type {PoseLike} */
  let targetPose;

  function reset(name = def.names[def.initial]) {
    const index = def.names.indexOf(name);
    if (index < 0) throw new Error(`stateMachine.reset: unknown state "${name}"`);
    current = index;
    source = NONE;
    st.fill(0);
  }

  /** Sets the tree's parameter from `params` and returns its internals. */
  function treeFor(state, params) {
    const tree = def.trees[state];
    const value = params[def.params[state]];
    tree.state[TREE_PARAM] = value === undefined ? 0 : value;
    return tree;
  }

  /** Cycle length of `state` in seconds. Writes it to `clock[0]`. */
  function durationOf(state, params) {
    const tree = def.trees[state];
    if (tree === null) {
      clock[0] = def.motions[state].duration;
    } else {
      treeFor(state, params).updateDuration();
      clock[0] = tree.state[TREE_DURATION];
    }
  }

  /** Advances the time in `st[slot]` of `state` by `st[DT]`. */
  function advance(state, slot, params) {
    const step = st[DT] * def.speeds[state];
    const tree = def.trees[state];
    if (tree === null || !def.motions[state].sync) {
      st[slot] += step;
      return;
    }
    durationOf(state, params);
    if (clock[0] > 0) st[slot] += step / clock[0];
  }

  /** Whether `state` has played at least `cycles` cycles. */
  function hasPlayed(state, slot, cycles, params) {
    if (def.trees[state] !== null && def.motions[state].sync) return st[slot] >= cycles;
    durationOf(state, params);
    return clock[0] > 0 ? st[slot] >= cycles * clock[0] : true;
  }

  function sampleState(state, slot, skeleton, pose, params) {
    pose.translations.set(skeleton.bindTranslations);
    pose.rotations.set(skeleton.bindRotations);
    pose.scales.set(skeleton.bindScales);
    const tree = def.trees[state];
    if (tree === null) {
      clock[0] = st[slot];
      sampleClipAtClock(def.motions[state], skeleton, pose, def.loops[state] === 1);
    } else {
      treeFor(state, params).state[TREE_TIME] = st[slot];
      tree.evaluateAtState(skeleton, pose);
    }
  }

  /**
   * Writes the output of the current fade into `out`. `out` may be `sourcePose`.
   * @param {SkeletonLike} skeleton @param {PoseLike} out @param {Record<string, any>} params
   */
  function sampleFade(skeleton, out, params) {
    sampleState(current, TIME, skeleton, targetPose, params);
    if (source !== FROZEN) sampleState(source, SOURCE_TIME, skeleton, sourcePose, params);
    amount[0] = st[ELAPSED] / st[FADE];
    const n = out.rotations.length >> 2;
    for (let i = 0; i < n; i++) blendBone(sourcePose, targetPose, out, i);
  }

  /** @param {SkeletonLike} skeleton @param {Record<string, any>} params */
  function startTransitions(skeleton, params) {
    for (let i = 0; i < def.from.length; i++) {
      const to = def.to[i];
      if (def.from[i] === ANY ? to === current : def.from[i] !== current) continue;
      const exitTime = def.exitTimes[i];
      if (exitTime >= 0 && !hasPlayed(current, TIME, exitTime, params)) continue;
      const condition = def.conditions[i];
      if (condition !== null && !condition(params)) continue;
      if (source === NONE) {
        source = current;
        st[SOURCE_TIME] = st[TIME];
      } else {
        sampleFade(skeleton, sourcePose, params);
        source = FROZEN;
      }
      current = to;
      st[TIME] = 0;
      st[ELAPSED] = 0;
      st[FADE] = def.durations[i];
      return;
    }
  }

  /**
   * Advances the machine by `dt` seconds and writes the full output pose into `out`, starting
   * from the bind pose. Allocation-free after the first call for a skeleton.
   * @param {number} dt Seconds since the last update.
   * @param {Record<string, any>} params Read by conditions and blend tree states.
   * @param {SkeletonLike} skeleton
   * @param {PoseLike} out
   * @returns {PoseLike} out
   */
  function update(dt, params, skeleton, out) {
    if (skeleton !== poseSkeleton) {
      poseSkeleton = skeleton;
      sourcePose = poseLike(out);
      targetPose = poseLike(out);
    }
    st[DT] = dt;
    advance(current, TIME, params);
    if (source >= 0) advance(source, SOURCE_TIME, params);
    if (source !== NONE) st[ELAPSED] += dt;
    if (source !== NONE && st[ELAPSED] >= st[FADE]) source = NONE;
    startTransitions(skeleton, params);
    if (source !== NONE && st[ELAPSED] >= st[FADE]) source = NONE;

    if (source === NONE) sampleState(current, TIME, skeleton, out, params);
    else sampleFade(skeleton, out, params);
    return out;
  }

  return Object.freeze({
    update,
    reset,
    /** Name of the current state, or the state being faded into. */
    get state() {
      return def.names[current];
    },
    /** Name of the state being faded out of, or `null` when not fading or fading from a frozen pose. */
    get previousState() {
      return source >= 0 ? def.names[source] : null;
    },
    /** Weight of the current state in the output: rises from 0 to 1 over a cross-fade. */
    get fadeWeight() {
      return source === NONE ? 1 : st[ELAPSED] / st[FADE];
    },
    /** Time in the current state: seconds, or cycles for a synced blend tree. */
    get time() {
      return st[TIME];
    },
  });
}

/** @param {PoseLike} pose */
function poseLike(pose) {
  return {
    translations: new Float32Array(pose.translations.length),
    rotations: new Float32Array(pose.rotations.length),
    scales: new Float32Array(pose.scales.length),
  };
}
