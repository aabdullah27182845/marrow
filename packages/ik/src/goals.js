// @ts-check
import { rotateJoint } from './chain.js';
import { ANGLE, axisAngleAt, directionAt, fromToAt, scalars } from './quat-ops.js';

/** @typedef {import('./scratch.js').IKScratch} IKScratch */

// Bone direction at 0, goal direction at 3, rotation at 6, axis at 10.
const t = new Float64Array(13);
const NUDGE_ANGLE = 0.1;

/**
 * Bends every inner joint slightly when the whole chain lies on the line from its root through
 * `target`. Iterative solvers cannot fold such a chain, because every rotation they compute for
 * it is the identity; a slight bend gives them a direction to fold in. Any other pose is left
 * alone, so a chain held back by its constraints does not jitter from frame to frame.
 * @param {IKScratch} s @param {ArrayLike<number>} target
 */
export function unstraighten(s, target) {
  const p = s.positions;
  if (s.length < 3 || !directionAt(t, 3, p, 0, target, 0)) return;
  let total = 0;
  for (let i = 0; i < s.length - 1; i++) total += s.lengths[i];
  for (let k = 1; k < s.length; k++) {
    const x = p[k * 3] - p[0];
    const y = p[k * 3 + 1] - p[1];
    const z = p[k * 3 + 2] - p[2];
    const along = x * t[3] + y * t[4] + z * t[5];
    const ox = x - t[3] * along;
    const oy = y - t[4] * along;
    const oz = z - t[5] * along;
    if (ox * ox + oy * oy + oz * oz > 1e-12 * total * total) return;
  }
  if (!directionAt(t, 0, p, 0, p, 3)) return;
  if (Math.abs(t[0]) < 0.9) {
    t[10] = 0;
    t[11] = t[2];
    t[12] = -t[1];
  } else {
    t[10] = -t[2];
    t[11] = 0;
    t[12] = t[0];
  }
  const len = Math.sqrt(t[10] * t[10] + t[11] * t[11] + t[12] * t[12]);
  t[10] /= len;
  t[11] /= len;
  t[12] /= len;
  scalars[ANGLE] = NUDGE_ANGLE;
  axisAngleAt(t, 6, t, 10);
  for (let j = 1; j < s.length - 1; j++) rotateJoint(s, j, t, 6);
}

/**
 * Rotates each joint so the next joint lies on the line toward its goal in `s.goals`, root first.
 * @param {IKScratch} s
 */
export function followGoals(s) {
  const p = s.positions;
  for (let j = 0; j < s.length - 1; j++) {
    if (!directionAt(t, 0, p, j * 3, p, j * 3 + 3)) continue;
    if (!directionAt(t, 3, p, j * 3, s.goals, j * 3 + 3)) continue;
    fromToAt(t, 6, t, 0, t, 3);
    rotateJoint(s, j, t, 6);
  }
}

/**
 * Straightens the chain along the line from its root toward `target`.
 * @param {IKScratch} s @param {ArrayLike<number>} target
 */
export function extendToward(s, target) {
  const p = s.positions;
  const g = s.goals;
  if (!directionAt(t, 0, p, 0, target, 0)) return;
  g[0] = p[0];
  g[1] = p[1];
  g[2] = p[2];
  for (let i = 0; i < s.length - 1; i++) {
    const len = s.lengths[i];
    g[i * 3 + 3] = g[i * 3] + t[0] * len;
    g[i * 3 + 4] = g[i * 3 + 1] + t[1] * len;
    g[i * 3 + 5] = g[i * 3 + 2] + t[2] * len;
  }
  followGoals(s);
}
