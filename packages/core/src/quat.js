// @ts-check

/** @typedef {Float32Array | number[]} QuatOut */

const EPSILON = 1e-6;

/**
 * Creates an identity quaternion `[0, 0, 0, 1]`.
 * @returns {Float32Array} A new `Float32Array(4)`.
 */
export function create() {
  const out = new Float32Array(4);
  out[3] = 1;
  return out;
}

/**
 * Sets the components of a quaternion.
 * @param {QuatOut} out
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @returns {QuatOut} out
 */
export function set(out, x, y, z, w) {
  out[0] = x;
  out[1] = y;
  out[2] = z;
  out[3] = w;
  return out;
}

/**
 * Copies a quaternion.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} a
 * @returns {QuatOut} out
 */
export function copy(out, a) {
  out[0] = a[0];
  out[1] = a[1];
  out[2] = a[2];
  out[3] = a[3];
  return out;
}

/**
 * Hamilton product `a * b`: the rotation `b` followed by `a`. Safe when `out` aliases an input.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {QuatOut} out
 */
export function multiply(out, a, b) {
  const ax = a[0],
    ay = a[1],
    az = a[2],
    aw = a[3];
  const bx = b[0],
    by = b[1],
    bz = b[2],
    bw = b[3];
  out[0] = ax * bw + aw * bx + ay * bz - az * by;
  out[1] = ay * bw + aw * by + az * bx - ax * bz;
  out[2] = az * bw + aw * bz + ax * by - ay * bx;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}

/**
 * Inverse of a quaternion. For unit quaternions this is the conjugate. A zero quaternion gives zero.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} a
 * @returns {QuatOut} out
 */
export function invert(out, a) {
  const d = a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3];
  const inv = d > 0 ? 1 / d : 0;
  out[0] = -a[0] * inv;
  out[1] = -a[1] * inv;
  out[2] = -a[2] * inv;
  out[3] = a[3] * inv;
  return out;
}

/**
 * Scales a quaternion to unit length. A zero quaternion becomes the identity.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} a
 * @returns {QuatOut} out
 */
export function normalize(out, a) {
  const len = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]);
  if (len === 0) return set(out, 0, 0, 0, 1);
  const inv = 1 / len;
  out[0] = a[0] * inv;
  out[1] = a[1] * inv;
  out[2] = a[2] * inv;
  out[3] = a[3] * inv;
  return out;
}

/**
 * Spherical linear interpolation between two unit quaternions, along the shortest path.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @param {number} t
 * @returns {QuatOut} out
 */
export function slerp(out, a, b, t) {
  const ax = a[0],
    ay = a[1],
    az = a[2],
    aw = a[3];
  let bx = b[0],
    by = b[1],
    bz = b[2],
    bw = b[3];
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
  out[0] = s0 * ax + s1 * bx;
  out[1] = s0 * ay + s1 * by;
  out[2] = s0 * az + s1 * bz;
  out[3] = s0 * aw + s1 * bw;
  return normalize(out, out);
}

/**
 * Rotates a vector by a unit quaternion. Safe when `out` aliases `v`.
 * @param {Float32Array|number[]} out
 * @param {ArrayLike<number>} q Unit quaternion.
 * @param {ArrayLike<number>} v
 * @returns {Float32Array|number[]} out
 */
export function rotateVec3(out, q, v) {
  const qx = q[0],
    qy = q[1],
    qz = q[2],
    qw = q[3];
  const vx = v[0],
    vy = v[1],
    vz = v[2];
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out[0] = vx + qw * tx + (qy * tz - qz * ty);
  out[1] = vy + qw * ty + (qz * tx - qx * tz);
  out[2] = vz + qw * tz + (qx * ty - qy * tx);
  return out;
}

export { fromAxisAngle, fromEuler, toAxisAngle, fromUnitVectors } from './quat-convert.js';
