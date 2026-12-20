// @ts-check
import { computeWorld } from '@marrowjs/core';
import { constrainAt } from './constraints.js';
import {
  conjAt,
  copyQuatAt,
  directionAt,
  identityAt,
  LENGTH,
  mulAt,
  normalizeQuatAt,
  rotateAt,
  scalars,
} from './quat-ops.js';

/** @typedef {import('./scratch.js').IKScratch} IKScratch */
/** @typedef {import('./scratch.js').Skeleton} Skeleton */
/** @typedef {import('./scratch.js').Pose} Pose */
/** @typedef {import('./constraints.js').ConstraintEntry} ConstraintEntry */

// How a chain is solved: joint positions start from forward kinematics and the solver applies
// world-space rotations at joints. A rotation at joint j moves every later joint rigidly about
// joint j, so bone lengths hold by construction. `deltas[k]` accumulates the world rotation
// applied to chain bone k, including what it inherits; bones between two chain bones follow the
// earlier one. Local rotations are recovered once at the end.

/** Per-call settings, kept in a buffer so fractions never travel as arguments. */
export const params = new Float64Array(2);
export const TOLERANCE = 0;
export const WEIGHT = 1;

// Quaternion temps at 0, 4, 8, 12 and 20; vector temp at 16.
const t = new Float64Array(24);

/**
 * Loads the chain into `s` from the pose's forward kinematics.
 * @param {IKScratch} s
 * @param {Skeleton} skeleton
 * @param {Pose} pose
 * @param {ArrayLike<number>} chain Bone indices from root to tip; each a descendant of the last.
 * @param {readonly ConstraintEntry[] | null | undefined} constraints Parallel to `chain`.
 * @param {string} caller Function name for error messages.
 */
export function beginChain(s, skeleton, pose, chain, constraints, caller) {
  const n = chain.length;
  const parents = skeleton.parents;
  if (s.boneCount < skeleton.boneCount) {
    throw new RangeError(`${caller}: scratch was created for a smaller skeleton`);
  }
  if (constraints != null && constraints.length !== n) {
    throw new RangeError(`${caller}: constraints must have one entry per chain bone`);
  }
  for (let i = 0; i < n; i++) {
    const b = chain[i];
    if (!(Number.isInteger(b) && b >= 0 && b < skeleton.boneCount)) {
      throw new RangeError(`${caller}: bone ${b} is out of range`);
    }
    if (i > 0 && !isDescendant(parents, b, chain[i - 1])) {
      throw new RangeError(`${caller}: bone ${b} is not a descendant of bone ${chain[i - 1]}`);
    }
    s.chain[i] = b;
  }

  computeWorld(skeleton, pose, s.world);
  const rotations = pose.rotations;
  const wr = s.worldRotations;
  const last = chain[n - 1];
  for (let i = 0; i <= last; i++) {
    const p = parents[i];
    if (p < 0) copyQuatAt(wr, i * 4, rotations, i * 4);
    else mulAt(wr, i * 4, wr, p * 4, rotations, i * 4);
    normalizeQuatAt(wr, i * 4);
  }

  for (let i = 0; i < n; i++) {
    const b = chain[i];
    const p = parents[b];
    s.positions[i * 3] = s.world[b * 16 + 12];
    s.positions[i * 3 + 1] = s.world[b * 16 + 13];
    s.positions[i * 3 + 2] = s.world[b * 16 + 14];
    copyQuatAt(s.rest, i * 4, wr, b * 4);
    if (p < 0) identityAt(s.parentRest, i * 4);
    else copyQuatAt(s.parentRest, i * 4, wr, p * 4);
    identityAt(s.deltas, i * 4);
  }
  for (let i = 0; i < n - 1; i++) {
    directionAt(t, 16, s.positions, i * 3, s.positions, i * 3 + 3);
    s.lengths[i] = scalars[LENGTH];
  }
  s.length = n;
  s.skeleton = skeleton;
  s.pose = pose;
  s.constraints = constraints ?? null;
}

/**
 * @param {ArrayLike<number>} parents
 * @param {number} bone
 * @param {number} ancestor
 */
function isDescendant(parents, bone, ancestor) {
  let b = parents[bone];
  while (b > ancestor) b = parents[b];
  return b === ancestor;
}

/**
 * Current world rotation of chain bone j's parent, written to `out[o]`.
 * @param {IKScratch} s @param {number} j @param {Float64Array} out @param {number} o
 */
function parentRotation(s, j, out, o) {
  if (j === 0) copyQuatAt(out, o, s.parentRest, 0);
  else mulAt(out, o, s.deltas, (j - 1) * 4, s.parentRest, j * 4);
}

/**
 * Applies the world rotation `r[ro]` at chain joint j, limited by that bone's constraints.
 * @param {IKScratch} s @param {number} j
 * @param {Float64Array} r @param {number} ro
 */
export function rotateJoint(s, j, r, ro) {
  const entry = s.constraints === null ? null : s.constraints[j];
  if (entry) {
    const skeleton = /** @type {Skeleton} */ (s.skeleton);
    mulAt(t, 0, s.deltas, j * 4, s.rest, j * 4);
    parentRotation(s, j, t, 4);
    mulAt(t, 8, r, ro, t, 0);
    conjAt(t, 12, t, 4);
    mulAt(t, 12, t, 12, t, 8);
    constrainAt(entry, skeleton.bindRotations, s.chain[j] * 4, t, 12);
    mulAt(t, 8, t, 4, t, 12);
    conjAt(t, 0, t, 0);
    mulAt(t, 8, t, 8, t, 0);
    normalizeQuatAt(t, 8);
    r = t;
    ro = 8;
  }
  const n = s.length;
  for (let k = j; k < n; k++) {
    mulAt(s.deltas, k * 4, r, ro, s.deltas, k * 4);
    normalizeQuatAt(s.deltas, k * 4);
  }
  const p = s.positions;
  for (let k = j + 1; k < n; k++) {
    t[16] = p[k * 3] - p[j * 3];
    t[17] = p[k * 3 + 1] - p[j * 3 + 1];
    t[18] = p[k * 3 + 2] - p[j * 3 + 2];
    rotateAt(t, 16, r, ro, t, 16);
    p[k * 3] = p[j * 3] + t[16];
    p[k * 3 + 1] = p[j * 3 + 1] + t[17];
    p[k * 3 + 2] = p[j * 3 + 2] + t[18];
  }
}

/**
 * Brings every constrained bone of the chain inside its limits, root first.
 * @param {IKScratch} s
 */
export function projectConstraints(s) {
  if (s.constraints === null) return;
  identityAt(t, 20);
  for (let j = 0; j < s.length; j++) if (s.constraints[j]) rotateJoint(s, j, t, 20);
}

/**
 * Whether the chain's last joint is within `params[TOLERANCE]` of `target`.
 * @param {IKScratch} s @param {ArrayLike<number>} target
 */
export function isReached(s, target) {
  directionAt(t, 16, s.positions, (s.length - 1) * 3, target, 0);
  return scalars[LENGTH] <= params[TOLERANCE];
}

/**
 * Whether `target` is at least as far from the root as the chain is long.
 * @param {IKScratch} s @param {ArrayLike<number>} target
 */
export function isBeyondReach(s, target) {
  let total = 0;
  for (let i = 0; i < s.length - 1; i++) total += s.lengths[i];
  directionAt(t, 16, s.positions, 0, target, 0);
  return scalars[LENGTH] >= total;
}

/**
 * Writes the solved local rotations into the pose, blended with the incoming pose by
 * `params[WEIGHT]`.
 * @param {IKScratch} s
 */
export function writeBack(s) {
  const pose = /** @type {Pose} */ (s.pose);
  const rotations = pose.rotations;
  const weight = params[WEIGHT];
  for (let i = 0; i < s.length; i++) {
    const o = s.chain[i] * 4;
    parentRotation(s, i, t, 0);
    conjAt(t, 0, t, 0);
    mulAt(t, 4, s.deltas, i * 4, s.rest, i * 4);
    mulAt(t, 4, t, 0, t, 4);
    normalizeQuatAt(t, 4);
    if (weight < 1) {
      // Slerp from the incoming local rotation, still in the pose, toward the solved one.
      let ax = rotations[o],
        ay = rotations[o + 1],
        az = rotations[o + 2],
        aw = rotations[o + 3];
      let cos = ax * t[4] + ay * t[5] + az * t[6] + aw * t[7];
      if (cos < 0) {
        cos = -cos;
        ax = -ax;
        ay = -ay;
        az = -az;
        aw = -aw;
      }
      let s0 = 1 - weight;
      let s1 = weight;
      if (cos < 1 - 1e-9) {
        const omega = Math.acos(cos);
        const sin = Math.sin(omega);
        s0 = Math.sin(s0 * omega) / sin;
        s1 = Math.sin(s1 * omega) / sin;
      }
      t[4] = s0 * ax + s1 * t[4];
      t[5] = s0 * ay + s1 * t[5];
      t[6] = s0 * az + s1 * t[6];
      t[7] = s0 * aw + s1 * t[7];
      normalizeQuatAt(t, 4);
    }
    rotations[o] = t[4];
    rotations[o + 1] = t[5];
    rotations[o + 2] = t[6];
    rotations[o + 3] = t[7];
  }
}
