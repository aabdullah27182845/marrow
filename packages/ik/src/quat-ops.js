// @ts-check

// Offset-based quaternion and vector kernels for the solvers. Every number argument is an integer
// offset. Fractions travel through `scalars` instead, because V8 boxes a fractional argument
// into a heap object when it does not inline the call.

/** @typedef {Float64Array | Float32Array} Buffer */

/** Shared slots for fractional inputs and outputs of the kernels below. */
export const scalars = new Float64Array(4);
/** Slot read by {@link axisAngleAt}. */
export const ANGLE = 0;
/** Slot written by {@link directionAt}. */
export const LENGTH = 1;

const EPSILON = 1e-12;

/**
 * Hamilton product `a * b`. Safe when `out` aliases an input.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 * @param {ArrayLike<number>} b @param {number} bo
 */
export function mulAt(out, o, a, ao, b, bo) {
  const ax = a[ao],
    ay = a[ao + 1],
    az = a[ao + 2],
    aw = a[ao + 3];
  const bx = b[bo],
    by = b[bo + 1],
    bz = b[bo + 2],
    bw = b[bo + 3];
  out[o] = ax * bw + aw * bx + ay * bz - az * by;
  out[o + 1] = ay * bw + aw * by + az * bx - ax * bz;
  out[o + 2] = az * bw + aw * bz + ax * by - ay * bx;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/**
 * Conjugate, which is the inverse of a unit quaternion.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 */
export function conjAt(out, o, a, ao) {
  out[o] = -a[ao];
  out[o + 1] = -a[ao + 1];
  out[o + 2] = -a[ao + 2];
  out[o + 3] = a[ao + 3];
}

/**
 * Copies a quaternion.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 */
export function copyQuatAt(out, o, a, ao) {
  out[o] = a[ao];
  out[o + 1] = a[ao + 1];
  out[o + 2] = a[ao + 2];
  out[o + 3] = a[ao + 3];
}

/**
 * Writes the identity quaternion.
 * @param {Buffer} out @param {number} o
 */
export function identityAt(out, o) {
  out[o] = 0;
  out[o + 1] = 0;
  out[o + 2] = 0;
  out[o + 3] = 1;
}

/**
 * Scales a quaternion to unit length in place. A zero quaternion becomes the identity.
 * @param {Buffer} a @param {number} o
 */
export function normalizeQuatAt(a, o) {
  const len = Math.sqrt(
    a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2] + a[o + 3] * a[o + 3],
  );
  if (len < EPSILON) {
    identityAt(a, o);
    return;
  }
  a[o] /= len;
  a[o + 1] /= len;
  a[o + 2] /= len;
  a[o + 3] /= len;
}

/**
 * Rotates a vector by a unit quaternion. Safe when `out` aliases `v`.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} q @param {number} qo
 * @param {ArrayLike<number>} v @param {number} vo
 */
export function rotateAt(out, o, q, qo, v, vo) {
  const qx = q[qo],
    qy = q[qo + 1],
    qz = q[qo + 2],
    qw = q[qo + 3];
  const vx = v[vo],
    vy = v[vo + 1],
    vz = v[vo + 2];
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out[o] = vx + qw * tx + (qy * tz - qz * ty);
  out[o + 1] = vy + qw * ty + (qz * tx - qx * tz);
  out[o + 2] = vz + qw * tz + (qx * ty - qy * tx);
}

/**
 * Writes the unit direction from `a` to `b` and stores the distance in `scalars[LENGTH]`.
 * Returns `false`, leaving `out` untouched, when the points coincide.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 * @param {ArrayLike<number>} b @param {number} bo
 * @returns {boolean}
 */
export function directionAt(out, o, a, ao, b, bo) {
  const x = b[bo] - a[ao];
  const y = b[bo + 1] - a[ao + 1];
  const z = b[bo + 2] - a[ao + 2];
  const len = Math.sqrt(x * x + y * y + z * z);
  scalars[LENGTH] = len;
  if (len < EPSILON) return false;
  out[o] = x / len;
  out[o + 1] = y / len;
  out[o + 2] = z / len;
  return true;
}

/**
 * Rotation by `scalars[ANGLE]` radians about a unit axis.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} axis @param {number} ao
 */
export function axisAngleAt(out, o, axis, ao) {
  const half = scalars[ANGLE] / 2;
  const s = Math.sin(half);
  out[o] = axis[ao] * s;
  out[o + 1] = axis[ao + 1] * s;
  out[o + 2] = axis[ao + 2] * s;
  out[o + 3] = Math.cos(half);
}

/**
 * Shortest rotation taking unit vector `a` onto unit vector `b`. Opposite vectors give a half
 * turn about an axis perpendicular to `a`.
 * @param {Buffer} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 * @param {ArrayLike<number>} b @param {number} bo
 */
export function fromToAt(out, o, a, ao, b, bo) {
  const ax = a[ao],
    ay = a[ao + 1],
    az = a[ao + 2];
  const bx = b[bo],
    by = b[bo + 1],
    bz = b[bo + 2];
  const w = 1 + ax * bx + ay * by + az * bz;
  if (w < 1e-9) {
    // Cross `a` with the world axis it is least aligned with.
    if (Math.abs(ax) < 0.9) {
      out[o] = 0;
      out[o + 1] = az;
      out[o + 2] = -ay;
    } else {
      out[o] = -az;
      out[o + 1] = 0;
      out[o + 2] = ax;
    }
    out[o + 3] = 0;
  } else {
    out[o] = ay * bz - az * by;
    out[o + 1] = az * bx - ax * bz;
    out[o + 2] = ax * by - ay * bx;
    out[o + 3] = w;
  }
  normalizeQuatAt(out, o);
}
