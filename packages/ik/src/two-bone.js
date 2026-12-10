// @ts-check
import {
  beginChain,
  isReached,
  params,
  rotateJoint,
  TOLERANCE,
  WEIGHT,
  writeBack,
} from './chain.js';
import { ANGLE, axisAngleAt, directionAt, fromToAt, LENGTH, scalars } from './quat-ops.js';
import { scratchFor } from './scratch.js';
import { checkSettings, checkVec3 } from './validate.js';

/** @typedef {import('./scratch.js').IKScratch} IKScratch */
/** @typedef {import('./scratch.js').Skeleton} Skeleton */
/** @typedef {import('./scratch.js').Pose} Pose */

const CALLER = 'solveTwoBone';
const chain = new Int32Array(3);
// Directions at 0, 3 and 6, axis at 9, rotation at 12.
const t = new Float64Array(16);

/**
 * Analytic two-bone IK for limbs: root (shoulder, hip), mid (elbow, knee) and tip (wrist, ankle).
 * Bends the mid joint about its current bend axis until the limb spans the target distance,
 * aims the root at the target, then turns the limb about the root-to-target line so the mid
 * joint points toward `pole`. Modifies `pose` in place. Allocation-free.
 *
 * Targets out of reach fully extend the limb toward them; targets too close fully fold it.
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @param {{
 *   root: number, mid: number, tip: number,
 *   target: ArrayLike<number>,
 *   pole?: ArrayLike<number> | null,
 *   weight?: number,
 *   tolerance?: number,
 * }} options `mid` must descend from `root`, and `tip` from `mid`. `target` and `pole` are
 *   world-space points. Without a pole the limb keeps its current bend plane. `weight` (blend
 *   from the incoming pose) defaults to 1 and `tolerance` (world units) to 1e-3.
 * @param {IKScratch} [scratch] From `createIKScratch`. Defaults to one cached per skeleton.
 * @returns {boolean} Whether the solved pose, before weighting, puts the tip within `tolerance`
 *   of the target.
 */
export function solveTwoBone(skeleton, pose, options, scratch = scratchFor(skeleton)) {
  const { root, mid, tip, target, pole, weight = 1, tolerance = 1e-3 } = options;
  checkVec3(CALLER, 'target', target);
  if (pole != null) checkVec3(CALLER, 'pole', pole);
  params[TOLERANCE] = tolerance;
  params[WEIGHT] = weight;
  checkSettings(CALLER);
  if (!(Number.isInteger(root) && Number.isInteger(mid) && Number.isInteger(tip))) {
    throw new TypeError(`${CALLER}: root, mid and tip must be bone indices`);
  }
  chain[0] = root;
  chain[1] = mid;
  chain[2] = tip;
  beginChain(scratch, skeleton, pose, chain, null, CALLER);
  if (weight === 0) return isReached(scratch, target);

  bend(scratch, target, pole);
  const p = scratch.positions;
  if (directionAt(t, 0, p, 0, p, 6) && directionAt(t, 3, p, 0, target, 0)) {
    fromToAt(t, 12, t, 0, t, 3);
    rotateJoint(scratch, 0, t, 12);
  }
  if (pole != null) turnToward(scratch, pole);
  const reached = isReached(scratch, target);
  writeBack(scratch);
  return reached;
}

/**
 * Rotates the mid joint about the limb's bend axis until root and tip are as far apart as the
 * target allows.
 * @param {IKScratch} s @param {ArrayLike<number>} target @param {ArrayLike<number> | null | undefined} pole
 */
function bend(s, target, pole) {
  const p = s.positions;
  const a = s.lengths[0];
  const b = s.lengths[1];
  if (!(a > 0 && b > 0)) return;
  directionAt(t, 6, p, 0, target, 0);
  const d = Math.min(Math.max(scalars[LENGTH], Math.abs(a - b)), a + b);
  const cosInterior = Math.min(Math.max((a * a + b * b - d * d) / (2 * a * b), -1), 1);

  directionAt(t, 0, p, 0, p, 3);
  directionAt(t, 3, p, 3, p, 6);
  cross(t, 9, t, 0, t, 3);
  const sin = Math.sqrt(t[9] * t[9] + t[10] * t[10] + t[11] * t[11]);
  const cos = t[0] * t[3] + t[1] * t[4] + t[2] * t[5];
  if (sin > 1e-9) {
    t[9] /= sin;
    t[10] /= sin;
    t[11] /= sin;
  } else if (!straightAxis(s, target, pole)) {
    return;
  }
  scalars[ANGLE] = Math.acos(-cosInterior) - Math.atan2(sin, cos);
  axisAngleAt(t, 12, t, 9);
  rotateJoint(s, 1, t, 12);
}

/**
 * Picks a bend axis for a straight or fully folded limb, so the mid joint bends toward the pole
 * (or away from the target without one). Writes it to `t[9]`.
 * @param {IKScratch} s @param {ArrayLike<number>} target @param {ArrayLike<number> | null | undefined} pole
 * @returns {boolean}
 */
function straightAxis(s, target, pole) {
  const hint = pole ?? target;
  if (!directionAt(t, 6, s.positions, 0, hint, 0)) return false;
  cross(t, 9, t, 6, t, 0);
  let len = Math.sqrt(t[9] * t[9] + t[10] * t[10] + t[11] * t[11]);
  if (len < 1e-9) {
    // The hint lies along the limb: any perpendicular axis will do.
    t[9] = Math.abs(t[0]) < 0.9 ? 0 : -t[2];
    t[10] = Math.abs(t[0]) < 0.9 ? t[2] : 0;
    t[11] = Math.abs(t[0]) < 0.9 ? -t[1] : t[0];
    len = Math.sqrt(t[9] * t[9] + t[10] * t[10] + t[11] * t[11]);
  }
  t[9] /= len;
  t[10] /= len;
  t[11] /= len;
  return true;
}

/**
 * Turns the limb about the root-to-tip line so the mid joint lies in the half-plane of the pole.
 * @param {IKScratch} s @param {ArrayLike<number>} pole
 */
function turnToward(s, pole) {
  const p = s.positions;
  if (!directionAt(t, 9, p, 0, p, 6)) return;
  if (!rejectAt(0, p, 3, p) || !rejectAt(3, pole, 0, p)) return;
  cross(t, 6, t, 0, t, 3);
  scalars[ANGLE] = Math.atan2(
    t[6] * t[9] + t[7] * t[10] + t[8] * t[11],
    t[0] * t[3] + t[1] * t[4] + t[2] * t[5],
  );
  axisAngleAt(t, 12, t, 9);
  rotateJoint(s, 0, t, 12);
}

/**
 * Writes to `t[o]` the part of `point - root` perpendicular to the axis at `t[9]`.
 * Returns false when that part vanishes.
 * @param {number} o @param {ArrayLike<number>} point @param {number} po @param {Float64Array} p
 */
function rejectAt(o, point, po, p) {
  const x = point[po] - p[0];
  const y = point[po + 1] - p[1];
  const z = point[po + 2] - p[2];
  const along = x * t[9] + y * t[10] + z * t[11];
  t[o] = x - t[9] * along;
  t[o + 1] = y - t[10] * along;
  t[o + 2] = z - t[11] * along;
  return Math.sqrt(t[o] * t[o] + t[o + 1] * t[o + 1] + t[o + 2] * t[o + 2]) > 1e-9;
}

/**
 * @param {Float64Array} out @param {number} o
 * @param {Float64Array} a @param {number} ao
 * @param {Float64Array} b @param {number} bo
 */
function cross(out, o, a, ao, b, bo) {
  const x = a[ao + 1] * b[bo + 2] - a[ao + 2] * b[bo + 1];
  const y = a[ao + 2] * b[bo] - a[ao] * b[bo + 2];
  const z = a[ao] * b[bo + 1] - a[ao + 1] * b[bo];
  out[o] = x;
  out[o + 1] = y;
  out[o + 2] = z;
}
