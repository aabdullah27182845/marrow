// @ts-check
import {
  beginChain,
  isBeyondReach,
  isReached,
  params,
  projectConstraints,
  rotateJoint,
  TOLERANCE,
  WEIGHT,
  writeBack,
} from './chain.js';
import { extendToward, unstraighten } from './goals.js';
import { directionAt, fromToAt } from './quat-ops.js';
import { scratchFor } from './scratch.js';
import { checkChain, checkSettings, checkVec3 } from './validate.js';

/** @typedef {import('./scratch.js').IKScratch} IKScratch */
/** @typedef {import('./scratch.js').Skeleton} Skeleton */
/** @typedef {import('./scratch.js').Pose} Pose */
/** @typedef {import('./constraints.js').ConstraintEntry} ConstraintEntry */

/**
 * @typedef {{
 *   chain: ArrayLike<number>,
 *   target: ArrayLike<number>,
 *   iterations?: number,
 *   tolerance?: number,
 *   constraints?: readonly ConstraintEntry[] | null,
 *   weight?: number,
 * }} ChainOptions
 * `chain` lists bone indices from root to tip, each a descendant of the one before (bones in
 * between are carried along). The tip's position is the end effector; its rotation is kept.
 * `target` is world-space. `constraints`, if given, has one entry per chain bone: a constraint,
 * an array of constraints applied in order, or null.
 */

const CALLER = 'solveCCD';
// Effector direction at 0, target direction at 3, rotation at 6.
const t = new Float64Array(10);

/**
 * Cyclic coordinate descent: from the joint nearest the tip back to the root, rotates each joint
 * to swing the effector toward the target. Modifies `pose` in place. Allocation-free.
 *
 * A target beyond the chain's reach straightens the chain toward it.
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @param {ChainOptions} options `iterations` defaults to 10, `tolerance` (world units) to 1e-3,
 *   `weight` (blend from the incoming pose) to 1.
 * @param {IKScratch} [scratch] From `createIKScratch`. Defaults to one cached per skeleton.
 * @returns {boolean} Whether the solved pose, before weighting, puts the effector within
 *   `tolerance` of the target.
 */
export function solveCCD(skeleton, pose, options, scratch = scratchFor(skeleton)) {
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
    for (let i = 0; i < iterations && !isReached(scratch, target); i++) pass(scratch, target);
  }
  const reached = isReached(scratch, target);
  writeBack(scratch);
  return reached;
}

/**
 * One sweep from the joint before the tip back to the root.
 * @param {IKScratch} s @param {ArrayLike<number>} target
 */
function pass(s, target) {
  const p = s.positions;
  const tip = (s.length - 1) * 3;
  for (let j = s.length - 2; j >= 0; j--) {
    if (!directionAt(t, 0, p, j * 3, p, tip)) continue;
    if (!directionAt(t, 3, p, j * 3, target, 0)) continue;
    fromToAt(t, 6, t, 0, t, 3);
    rotateJoint(s, j, t, 6);
  }
}
