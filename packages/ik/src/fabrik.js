// @ts-check
import {
  beginChain,
  isBeyondReach,
  isReached,
  params,
  projectConstraints,
  TOLERANCE,
  WEIGHT,
  writeBack,
} from './chain.js';
import { extendToward, followGoals, unstraighten } from './goals.js';
import { scratchFor } from './scratch.js';
import { checkChain, checkSettings, checkVec3 } from './validate.js';

/** @typedef {import('./scratch.js').IKScratch} IKScratch */
/** @typedef {import('./scratch.js').Skeleton} Skeleton */
/** @typedef {import('./scratch.js').Pose} Pose */
/** @typedef {import('./ccd.js').ChainOptions} ChainOptions */

const CALLER = 'solveFABRIK';

/**
 * Forward and backward reaching IK. Each iteration moves the joint positions tip to root onto the
 * target and back onto the fixed root, then rotates the bones onto those positions, root first,
 * applying constraints as it goes. Modifies `pose` in place. Allocation-free.
 *
 * A target beyond the chain's reach straightens the chain toward it.
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @param {ChainOptions} options See {@link import('./ccd.js').solveCCD} for the fields and
 *   defaults.
 * @param {IKScratch} [scratch] From `createIKScratch`. Defaults to one cached per skeleton.
 * @returns {boolean} Whether the solved pose, before weighting, puts the effector within
 *   `tolerance` of the target.
 */
export function solveFABRIK(skeleton, pose, options, scratch = scratchFor(skeleton)) {
  const { chain, target, iterations = 10, tolerance = 1e-3, constraints, weight = 1 } = options;
  checkChain(CALLER, chain, iterations);
  checkVec3(CALLER, 'target', target);
  params[TOLERANCE] = tolerance;
  params[WEIGHT] = weight;
  checkSettings(CALLER);
  beginChain(scratch, skeleton, pose, chain, constraints, CALLER);
  if (weight === 0) return isReached(scratch, target);

  projectConstraints(scratch);
  if (isBeyondReach(scratch, target)) {
    extendToward(scratch, target);
  } else {
    if (!isReached(scratch, target)) unstraighten(scratch, target);
    for (let i = 0; i < iterations && !isReached(scratch, target); i++) {
      reach(scratch, target);
      followGoals(scratch);
    }
  }
  const reached = isReached(scratch, target);
  writeBack(scratch);
  return reached;
}

/**
 * Computes goal positions with one forward pass from the target and one backward pass from the
 * root, keeping each segment's length.
 * @param {IKScratch} s @param {ArrayLike<number>} target
 */
function reach(s, target) {
  const n = s.length;
  const g = s.goals;
  const p = s.positions;
  const last = (n - 1) * 3;
  for (let i = 0; i < last; i++) g[i] = p[i];
  g[last] = target[0];
  g[last + 1] = target[1];
  g[last + 2] = target[2];
  for (let i = n - 2; i >= 0; i--) place(s, i, i + 1, i);
  g[0] = p[0];
  g[1] = p[1];
  g[2] = p[2];
  for (let i = 1; i < n; i++) place(s, i, i - 1, i - 1);
}

/**
 * Moves goal `to` onto the sphere around goal `from` whose radius is the length of segment
 * `segment`, along the line through its current goal. Coinciding goals fall back to the current
 * bone direction.
 * @param {IKScratch} s @param {number} to @param {number} from @param {number} segment
 */
function place(s, to, from, segment) {
  const g = s.goals;
  const p = s.positions;
  const length = s.lengths[segment];
  to *= 3;
  from *= 3;
  let x = g[to] - g[from];
  let y = g[to + 1] - g[from + 1];
  let z = g[to + 2] - g[from + 2];
  let len = Math.sqrt(x * x + y * y + z * z);
  if (len < 1e-12) {
    x = p[to] - p[from];
    y = p[to + 1] - p[from + 1];
    z = p[to + 2] - p[from + 2];
    len = Math.sqrt(x * x + y * y + z * z);
    if (len < 1e-12) return;
  }
  const k = length / len;
  g[to] = g[from] + x * k;
  g[to + 1] = g[from + 1] + y * k;
  g[to + 2] = g[from + 2] + z * k;
}
