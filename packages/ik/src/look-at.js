// @ts-check
import { beginChain, params, rotateJoint, TOLERANCE, WEIGHT, writeBack } from './chain.js';
import {
  ANGLE,
  axisAngleAt,
  directionAt,
  fromToAt,
  mulAt,
  normalizeQuatAt,
  rotateAt,
  scalars,
} from './quat-ops.js';
import { scratchFor } from './scratch.js';
import { checkSettings, checkVec3 } from './validate.js';

/** @typedef {import('./scratch.js').IKScratch} IKScratch */
/** @typedef {import('./scratch.js').Skeleton} Skeleton */
/** @typedef {import('./scratch.js').Pose} Pose */

const CALLER = 'solveLookAt';
const FORWARD = [0, 0, 1];
const UP = [0, 1, 0];
const chain = new Int32Array(1);
// Forward at 0, up at 3, target direction at 6, rotations at 12 and 16, roll axis at 20.
const t = new Float64Array(24);
const maxTurn = new Float64Array(1);

/**
 * Turns one bone so its `forward` axis points at `target`, then rolls it about that line so its
 * `up` axis is as close as possible to world up (+Y). The turn is limited to `maxAngle` away from
 * the incoming pose. Modifies `pose` in place. Allocation-free.
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @param {{
 *   bone: number,
 *   target: ArrayLike<number>,
 *   forward?: ArrayLike<number>,
 *   up?: ArrayLike<number>,
 *   maxAngle?: number,
 *   weight?: number,
 *   tolerance?: number,
 * }} options `forward` (default +Z) and `up` (default +Y) are axes in the bone's own frame.
 *   `maxAngle` defaults to PI (no limit), `weight` (blend from the incoming pose) to 1, and
 *   `tolerance` (radians) to 1e-3.
 * @param {IKScratch} [scratch] From `createIKScratch`. Defaults to one cached per skeleton.
 * @returns {boolean} Whether the solved pose, before weighting, aims `forward` within `tolerance`
 *   of the target.
 */
export function solveLookAt(skeleton, pose, options, scratch = scratchFor(skeleton)) {
  const {
    bone,
    target,
    forward = FORWARD,
    up = UP,
    maxAngle = Math.PI,
    weight = 1,
    tolerance = 1e-3,
  } = options;
  checkVec3(CALLER, 'target', target);
  checkVec3(CALLER, 'forward', forward);
  checkVec3(CALLER, 'up', up);
  params[TOLERANCE] = tolerance;
  params[WEIGHT] = weight;
  checkSettings(CALLER);
  if (!(maxAngle >= 0)) throw new RangeError(`${CALLER}: maxAngle must be non-negative`);
  if (!Number.isInteger(bone)) throw new TypeError(`${CALLER}: bone must be a bone index`);
  if (!unitAt(0, forward) || !unitAt(3, up)) {
    throw new RangeError(`${CALLER}: forward and up must be non-zero`);
  }
  chain[0] = bone;
  beginChain(scratch, skeleton, pose, chain, null, CALLER);

  // Forward and up in world space, from the bone's current rotation.
  rotateAt(t, 0, scratch.rest, 0, t, 0);
  rotateAt(t, 3, scratch.rest, 0, t, 3);
  if (!directionAt(t, 6, scratch.positions, 0, target, 0)) return false;
  if (weight === 0) return isAimed();

  fromToAt(t, 12, t, 0, t, 6);
  roll();
  maxTurn[0] = maxAngle;
  limit();
  rotateJoint(scratch, 0, t, 12);
  writeBack(scratch);
  rotateAt(t, 0, t, 12, t, 0);
  return isAimed();
}

/** Whether the forward axis at `t[0]` is within `params[TOLERANCE]` of the direction at `t[6]`. */
function isAimed() {
  return Math.acos(Math.min(1, t[0] * t[6] + t[1] * t[7] + t[2] * t[8])) <= params[TOLERANCE];
}

/**
 * Normalizes `v` into `t[o]`.
 * @param {number} o @param {ArrayLike<number>} v
 */
function unitAt(o, v) {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (!(len > 0)) return false;
  t[o] = v[0] / len;
  t[o + 1] = v[1] / len;
  t[o + 2] = v[2] / len;
  return true;
}

/**
 * Follows the aiming rotation at `t[12]` with a roll about the target direction that brings the
 * up axis nearest world up. Skipped when either is parallel to the target direction.
 */
function roll() {
  rotateAt(t, 20, t, 12, t, 3);
  const d = t[6] * t[20] + t[7] * t[21] + t[8] * t[22];
  const ux = t[20] - t[6] * d;
  const uy = t[21] - t[7] * d;
  const uz = t[22] - t[8] * d;
  // World up (0, 1, 0) with its component along the target direction removed.
  const wx = -t[6] * t[7];
  const wy = 1 - t[7] * t[7];
  const wz = -t[8] * t[7];
  if (
    Math.sqrt(ux * ux + uy * uy + uz * uz) < 1e-9 ||
    Math.sqrt(wx * wx + wy * wy + wz * wz) < 1e-9
  )
    return;
  const cx = uy * wz - uz * wy;
  const cy = uz * wx - ux * wz;
  const cz = ux * wy - uy * wx;
  scalars[ANGLE] = Math.atan2(cx * t[6] + cy * t[7] + cz * t[8], ux * wx + uy * wy + uz * wz);
  axisAngleAt(t, 16, t, 6);
  mulAt(t, 12, t, 16, t, 12);
  normalizeQuatAt(t, 12);
}

/**
 * Shrinks the rotation at `t[12]` to at most `maxTurn[0]` radians, keeping its axis. Its `w` is
 * never negative: the aim turns about an axis perpendicular to the target direction and the roll
 * about the target direction, each by at most a half turn.
 */
function limit() {
  const maxAngle = maxTurn[0];
  const s = Math.sqrt(t[12] * t[12] + t[13] * t[13] + t[14] * t[14]);
  if (2 * Math.atan2(s, t[15]) <= maxAngle) return;
  t[20] = t[12] / s;
  t[21] = t[13] / s;
  t[22] = t[14] / s;
  scalars[ANGLE] = maxAngle;
  axisAngleAt(t, 12, t, 20);
}
