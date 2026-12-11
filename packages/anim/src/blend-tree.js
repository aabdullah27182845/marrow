// @ts-check
import { amount, blendBone } from './bone-blend.js';
import { clock, sampleClipAtClock } from './sample-clip.js';

/** @typedef {import('./clip.js').Clip} Clip */
/** @typedef {import('./blend.js').PoseLike} PoseLike */
/** @typedef {{ boneCount: number, indexOf(name: string): number }} SkeletonLike */

/**
 * @typedef {object} BlendTree1D
 * @property {readonly Clip[]} clips
 * @property {readonly number[]} thresholds
 * @property {boolean} sync
 * @property {(param: number, time: number, skeleton: SkeletonLike, out: PoseLike) => PoseLike} evaluate
 *   Samples the tree into `out`. Only channels the clips animate are written, as with
 *   `sampleClip`. Allocation-free after the first call for a skeleton.
 * @property {(param: number) => number} duration Cycle length in seconds at `param`: the clip
 *   durations blended with the same weights as the poses.
 */

const PARAM = 0;
const TIME = 1;
const WEIGHT = 2;
const DURATION = 3;

/**
 * Internals the state machine drives directly, so no fractional number crosses a call.
 * @type {WeakMap<object, { state: Float64Array, evaluateAtState: (skeleton: SkeletonLike, out: PoseLike) => void, updateDuration: () => void }>}
 */
export const treeInternals = new WeakMap();
export { PARAM as TREE_PARAM, TIME as TREE_TIME, DURATION as TREE_DURATION };

/**
 * Creates a 1D blend tree: clips placed along one parameter (speed, for example) at increasing
 * thresholds. Evaluating at a parameter blends the two neighbouring clips by where the parameter
 * falls between their thresholds; outside the range, the end clip plays alone. Clips loop.
 *
 * With `sync: true` the clips play in step, which keeps feet in phase when blending a walk with
 * a run of a different length. `time` is then a phase measured in cycles (0.5 is half way
 * through a cycle at any parameter), and callers advance it by `dt / tree.duration(param)`,
 * which stays smooth while the parameter changes. State machines do this for you.
 * @param {{ clips: Clip[], thresholds: number[], sync?: boolean }} options
 * @returns {Readonly<BlendTree1D>}
 */
export function createBlendTree1D({ clips, thresholds, sync = false }) {
  if (!Array.isArray(clips) || clips.length === 0) {
    throw new Error('createBlendTree1D: clips must be a non-empty array');
  }
  clips.forEach((clip, i) => {
    if (!clip || !Array.isArray(clip.tracks) || typeof clip.duration !== 'number') {
      throw new Error(`createBlendTree1D: clips[${i}] is not a clip from createClip`);
    }
  });
  if (!Array.isArray(thresholds) || thresholds.length !== clips.length) {
    throw new Error('createBlendTree1D: thresholds must have one number per clip');
  }
  thresholds.forEach((t, i) => {
    if (!Number.isFinite(t) || (i > 0 && !(t > thresholds[i - 1]))) {
      throw new Error('createBlendTree1D: thresholds must be finite and strictly increasing');
    }
  });
  if (typeof sync !== 'boolean') throw new Error('createBlendTree1D: sync must be a boolean');

  const last = clips.length - 1;
  const at = Float64Array.from(thresholds);
  const state = new Float64Array(4);
  /** @type {WeakMap<object, PoseLike>} */
  const scratchPoses = new WeakMap();

  /** Index of the lower clip at `state[PARAM]`; the upper clip's weight goes to `state[WEIGHT]`. */
  function segment() {
    const param = state[PARAM];
    state[WEIGHT] = 0;
    if (!(param > at[0])) return 0;
    if (param >= at[last]) return last;
    let lo = 0;
    while (param >= at[lo + 1]) lo++;
    state[WEIGHT] = (param - at[lo]) / (at[lo + 1] - at[lo]);
    return lo;
  }

  function updateDuration() {
    const lo = segment();
    const d = clips[lo].duration;
    state[DURATION] = state[WEIGHT] > 0 ? d + (clips[lo + 1].duration - d) * state[WEIGHT] : d;
  }

  /** @param {Clip} clip @param {SkeletonLike} skeleton @param {PoseLike} pose */
  function sampleAt(clip, skeleton, pose) {
    const time = state[TIME];
    clock[0] = sync ? (time - Math.floor(time)) * clip.duration : time;
    sampleClipAtClock(clip, skeleton, pose, true);
  }

  /** @param {SkeletonLike} skeleton @param {PoseLike} out */
  function evaluateAtState(skeleton, out) {
    const lo = segment();
    if (state[WEIGHT] === 0) {
      sampleAt(clips[lo], skeleton, out);
      return;
    }
    let upper = scratchPoses.get(skeleton);
    if (upper === undefined || upper.rotations.length !== out.rotations.length) {
      upper = {
        translations: new Float32Array(out.translations.length),
        rotations: new Float32Array(out.rotations.length),
        scales: new Float32Array(out.scales.length),
      };
      scratchPoses.set(skeleton, upper);
    }
    upper.translations.set(out.translations);
    upper.rotations.set(out.rotations);
    upper.scales.set(out.scales);
    const weight = state[WEIGHT];
    sampleAt(clips[lo], skeleton, out);
    sampleAt(clips[lo + 1], skeleton, upper);
    amount[0] = weight;
    const n = out.rotations.length >> 2;
    for (let i = 0; i < n; i++) blendBone(out, upper, out, i);
  }

  const tree = Object.freeze({
    clips: Object.freeze(clips.slice()),
    thresholds: Object.freeze(thresholds.slice()),
    sync,
    evaluate(param, time, skeleton, out) {
      state[PARAM] = param;
      state[TIME] = time;
      evaluateAtState(skeleton, out);
      return out;
    },
    duration(param) {
      state[PARAM] = param;
      updateDuration();
      return state[DURATION];
    },
  });
  treeInternals.set(tree, { state, evaluateAtState, updateDuration });
  return tree;
}
