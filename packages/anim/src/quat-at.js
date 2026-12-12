// @ts-check
// Quaternion and vector kernels that read and write packed arrays at offsets. They take only
// arrays and integer offsets, so calling them never boxes a number. Safe when outputs alias
// inputs.

/** @typedef {Float32Array | Float64Array} Floats */

/**
 * `out[o..o+4) = a * b`.
 * @param {Floats} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 * @param {ArrayLike<number>} b @param {number} bo
 */
export function mulAt(out, o, a, ao, b, bo) {
  const ax = a[ao];
  const ay = a[ao + 1];
  const az = a[ao + 2];
  const aw = a[ao + 3];
  const bx = b[bo];
  const by = b[bo + 1];
  const bz = b[bo + 2];
  const bw = b[bo + 3];
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/**
 * `out[o..o+4) = conjugate(a) * b`, which is `inverse(a) * b` for a unit `a`.
 * @param {Floats} out @param {number} o
 * @param {ArrayLike<number>} a @param {number} ao
 * @param {ArrayLike<number>} b @param {number} bo
 */
export function conjMulAt(out, o, a, ao, b, bo) {
  const ax = -a[ao];
  const ay = -a[ao + 1];
  const az = -a[ao + 2];
  const aw = a[ao + 3];
  const bx = b[bo];
  const by = b[bo + 1];
  const bz = b[bo + 2];
  const bw = b[bo + 3];
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/**
 * Normalises the quaternion at `q[o..o+4)` in place. A zero quaternion becomes the identity.
 * @param {Floats} q @param {number} o
 */
export function normalizeAt(q, o) {
  const len = Math.sqrt(
    q[o] * q[o] + q[o + 1] * q[o + 1] + q[o + 2] * q[o + 2] + q[o + 3] * q[o + 3],
  );
  if (len === 0) {
    q[o] = 0;
    q[o + 1] = 0;
    q[o + 2] = 0;
    q[o + 3] = 1;
    return;
  }
  for (let c = o; c < o + 4; c++) q[c] /= len;
}

/**
 * Rotates the vector `v[vo..vo+3)` by the unit quaternion `q[qo..qo+4)`, or by its inverse when
 * `inverse` is true, into `out[o..o+3)`.
 * @param {Floats} out @param {number} o
 * @param {ArrayLike<number>} q @param {number} qo
 * @param {ArrayLike<number>} v @param {number} vo
 * @param {boolean} inverse
 */
export function rotateAt(out, o, q, qo, v, vo, inverse) {
  const s = inverse ? -1 : 1;
  const qx = q[qo] * s;
  const qy = q[qo + 1] * s;
  const qz = q[qo + 2] * s;
  const qw = q[qo + 3];
  const vx = v[vo];
  const vy = v[vo + 1];
  const vz = v[vo + 2];
  // v + 2w(q × v) + 2q × (q × v)
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out[o] = vx + qw * tx + qy * tz - qz * ty;
  out[o + 1] = vy + qw * ty + qz * tx - qx * tz;
  out[o + 2] = vz + qw * tz + qx * ty - qy * tx;
}

/**
 * World rotations of every bone from local rotations, ignoring translation and scale.
 * @param {ArrayLike<number>} parents
 * @param {ArrayLike<number>} local Length `4n`.
 * @param {Floats} out Length `4n`.
 */
export function worldRotations(parents, local, out) {
  for (let i = 0; i < parents.length; i++) {
    const p = parents[i];
    if (p < 0) {
      for (let c = 0; c < 4; c++) out[i * 4 + c] = local[i * 4 + c];
    } else {
      mulAt(out, i * 4, out, p * 4, local, i * 4);
    }
    normalizeAt(out, i * 4);
  }
}
