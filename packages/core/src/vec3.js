// @ts-check

/** @typedef {Float32Array | number[]} Vec3Out */

/**
 * Creates a zero vector.
 * @returns {Float32Array} A new `Float32Array(3)`.
 */
export function create() {
  return new Float32Array(3);
}

/**
 * Sets the components of a vector.
 * @param {Vec3Out} out
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {Vec3Out} out
 */
export function set(out, x, y, z) {
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

/**
 * Copies a vector.
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @returns {Vec3Out} out
 */
export function copy(out, a) {
  out[0] = a[0];
  out[1] = a[1];
  out[2] = a[2];
  return out;
}

/**
 * Adds two vectors.
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {Vec3Out} out
 */
export function add(out, a, b) {
  out[0] = a[0] + b[0];
  out[1] = a[1] + b[1];
  out[2] = a[2] + b[2];
  return out;
}

/**
 * Subtracts `b` from `a`.
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {Vec3Out} out
 */
export function sub(out, a, b) {
  out[0] = a[0] - b[0];
  out[1] = a[1] - b[1];
  out[2] = a[2] - b[2];
  return out;
}

/**
 * Multiplies a vector by a scalar.
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @param {number} s
 * @returns {Vec3Out} out
 */
export function scale(out, a, s) {
  out[0] = a[0] * s;
  out[1] = a[1] * s;
  out[2] = a[2] * s;
  return out;
}

/**
 * Dot product of two vectors.
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {number}
 */
export function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Cross product `a × b`. Safe when `out` aliases an input.
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {Vec3Out} out
 */
export function cross(out, a, b) {
  const ax = a[0],
    ay = a[1],
    az = a[2];
  const bx = b[0],
    by = b[1],
    bz = b[2];
  out[0] = ay * bz - az * by;
  out[1] = az * bx - ax * bz;
  out[2] = ax * by - ay * bx;
  return out;
}

/**
 * Euclidean length of a vector.
 * @param {ArrayLike<number>} a
 * @returns {number}
 */
export function length(a) {
  return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
}

/**
 * Scales a vector to unit length. A zero vector stays zero.
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @returns {Vec3Out} out
 */
export function normalize(out, a) {
  const len = length(a);
  const inv = len > 0 ? 1 / len : 0;
  out[0] = a[0] * inv;
  out[1] = a[1] * inv;
  out[2] = a[2] * inv;
  return out;
}

/**
 * Linear interpolation from `a` (t = 0) to `b` (t = 1).
 * @param {Vec3Out} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @param {number} t
 * @returns {Vec3Out} out
 */
export function lerp(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}
