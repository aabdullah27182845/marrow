// @ts-check
// Per-bone blending kernels shared by the pose functions. V8 boxes fractional numbers passed to
// calls it does not inline, so the blend amount travels through `amount` instead of an argument.

/** @typedef {import('./blend.js').PoseLike} PoseLike */

/** `amount[0]` is the blend amount the kernels read. */
export const amount = new Float64Array(1);

const EPSILON = 1e-6;

/**
 * Shortest-path slerp from `a[ao..ao+4)` to `b[bo..bo+4)` by `amount[0]`, normalised, written
 * to `out[o..o+4)`. Safe when `out` aliases either input.
 * @param {ArrayLike<number>} a
 * @param {number} ao
 * @param {ArrayLike<number>} b
 * @param {number} bo
 * @param {Float32Array} out
 * @param {number} o
 */
export function slerpAt(a, ao, b, bo, out, o) {
  const t = amount[0];
  const ax = a[ao];
  const ay = a[ao + 1];
  const az = a[ao + 2];
  const aw = a[ao + 3];
  let bx = b[bo];
  let by = b[bo + 1];
  let bz = b[bo + 2];
  let bw = b[bo + 3];
  let cos = ax * bx + ay * by + az * bz + aw * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  let s0 = 1 - t;
  let s1 = t;
  if (cos < 1 - EPSILON) {
    const omega = Math.acos(cos);
    const sin = Math.sin(omega);
    s0 = Math.sin(s0 * omega) / sin;
    s1 = Math.sin(s1 * omega) / sin;
  }
  const x = s0 * ax + s1 * bx;
  const y = s0 * ay + s1 * by;
  const z = s0 * az + s1 * bz;
  const w = s0 * aw + s1 * bw;
  const len = Math.sqrt(x * x + y * y + z * z + w * w);
  out[o] = x / len;
  out[o + 1] = y / len;
  out[o + 2] = z / len;
  out[o + 3] = w / len;
}

/**
 * Blends bone `i` from `a` toward `b` by `amount[0]` into `out`: translation and scale lerp,
 * rotation slerps along the shortest path. Amount 0 copies `a` exactly and 1 copies `b`.
 * Safe when `out` aliases either input.
 * @param {PoseLike} a
 * @param {PoseLike} b
 * @param {PoseLike} out
 * @param {number} i
 */
export function blendBone(a, b, out, i) {
  const t = amount[0];
  const from = t >= 1 ? b : a;
  if (t <= 0 || t >= 1) {
    for (let c = i * 3; c < i * 3 + 3; c++) {
      out.translations[c] = from.translations[c];
      out.scales[c] = from.scales[c];
    }
    for (let c = i * 4; c < i * 4 + 4; c++) out.rotations[c] = from.rotations[c];
    return;
  }
  for (let c = i * 3; c < i * 3 + 3; c++) {
    const ta = a.translations[c];
    out.translations[c] = ta + (b.translations[c] - ta) * t;
    const sa = a.scales[c];
    out.scales[c] = sa + (b.scales[c] - sa) * t;
  }
  slerpAt(a.rotations, i * 4, b.rotations, i * 4, out.rotations, i * 4);
}

const IDENTITY = new Float32Array([0, 0, 0, 1]);
const delta = new Float32Array(4);

/**
 * Applies the additive (difference) transform of bone `i` in `additive` to `base` at
 * `amount[0]`, into `out`. Translation adds, scale multiplies, and rotation post-multiplies:
 * `base * slerp(identity, additive, amount)`. Safe when `out` aliases `base`.
 * @param {PoseLike} base
 * @param {PoseLike} additive
 * @param {PoseLike} out
 * @param {number} i
 */
export function addBone(base, additive, out, i) {
  const w = amount[0];
  for (let c = i * 3; c < i * 3 + 3; c++) {
    out.translations[c] = base.translations[c] + additive.translations[c] * w;
    out.scales[c] = base.scales[c] * (1 + (additive.scales[c] - 1) * w);
  }
  const o = i * 4;
  slerpAt(IDENTITY, 0, additive.rotations, o, delta, 0);
  const r = base.rotations;
  const ax = r[o];
  const ay = r[o + 1];
  const az = r[o + 2];
  const aw = r[o + 3];
  const bx = delta[0];
  const by = delta[1];
  const bz = delta[2];
  const bw = delta[3];
  out.rotations[o] = aw * bx + ax * bw + ay * bz - az * by;
  out.rotations[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out.rotations[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out.rotations[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/**
 * Writes the transform of bone `i` in `pose` relative to `reference` into `out`, so that
 * `addBone(reference, out, …)` at amount 1 gives `pose` back. A zero reference scale gives a
 * ratio of 1. Safe when `out` aliases either input.
 * @param {PoseLike} pose
 * @param {PoseLike} reference
 * @param {PoseLike} out
 * @param {number} i
 */
export function subtractBone(pose, reference, out, i) {
  for (let c = i * 3; c < i * 3 + 3; c++) {
    out.translations[c] = pose.translations[c] - reference.translations[c];
    const s = reference.scales[c];
    out.scales[c] = s === 0 ? 1 : pose.scales[c] / s;
  }
  const o = i * 4;
  const r = reference.rotations;
  const p = pose.rotations;
  const ax = -r[o];
  const ay = -r[o + 1];
  const az = -r[o + 2];
  const aw = r[o + 3];
  const bx = p[o];
  const by = p[o + 1];
  const bz = p[o + 2];
  const bw = p[o + 3];
  out.rotations[o] = aw * bx + ax * bw + ay * bz - az * by;
  out.rotations[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out.rotations[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out.rotations[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
