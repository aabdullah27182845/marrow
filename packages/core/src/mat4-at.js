// @ts-check
// Offset-based matrix kernels. Packed per-bone buffers are read and written in place, so hot
// paths never need to allocate subarray views. Internal: not exported from index.js.

/**
 * Writes the column-major TRS matrix at `out[o..o+16)`.
 * @param {Float32Array|number[]} out
 * @param {number} o Offset into `out`.
 * @param {ArrayLike<number>} t Translation buffer.
 * @param {number} to Offset into `t`.
 * @param {ArrayLike<number>} q Rotation buffer (unit quaternions).
 * @param {number} qo Offset into `q`.
 * @param {ArrayLike<number>} s Scale buffer.
 * @param {number} so Offset into `s`.
 * @returns {Float32Array|number[]} out
 */
export function composeAt(out, o, t, to, q, qo, s, so) {
  const x = q[qo],
    y = q[qo + 1],
    z = q[qo + 2],
    w = q[qo + 3];
  const x2 = x + x,
    y2 = y + y,
    z2 = z + z;
  const xx = x * x2,
    xy = x * y2,
    xz = x * z2;
  const yy = y * y2,
    yz = y * z2,
    zz = z * z2;
  const wx = w * x2,
    wy = w * y2,
    wz = w * z2;
  const sx = s[so],
    sy = s[so + 1],
    sz = s[so + 2];
  out[o] = (1 - (yy + zz)) * sx;
  out[o + 1] = (xy + wz) * sx;
  out[o + 2] = (xz - wy) * sx;
  out[o + 3] = 0;
  out[o + 4] = (xy - wz) * sy;
  out[o + 5] = (1 - (xx + zz)) * sy;
  out[o + 6] = (yz + wx) * sy;
  out[o + 7] = 0;
  out[o + 8] = (xz + wy) * sz;
  out[o + 9] = (yz - wx) * sz;
  out[o + 10] = (1 - (xx + yy)) * sz;
  out[o + 11] = 0;
  out[o + 12] = t[to];
  out[o + 13] = t[to + 1];
  out[o + 14] = t[to + 2];
  out[o + 15] = 1;
  return out;
}

/**
 * Writes `a * b` at `out[o..o+16)`. Safe when the output region overlaps either input region
 * exactly.
 * @param {Float32Array|number[]} out
 * @param {number} o
 * @param {ArrayLike<number>} a
 * @param {number} ao
 * @param {ArrayLike<number>} b
 * @param {number} bo
 * @returns {Float32Array|number[]} out
 */
export function multiplyAt(out, o, a, ao, b, bo) {
  const a00 = a[ao],
    a01 = a[ao + 1],
    a02 = a[ao + 2],
    a03 = a[ao + 3];
  const a10 = a[ao + 4],
    a11 = a[ao + 5],
    a12 = a[ao + 6],
    a13 = a[ao + 7];
  const a20 = a[ao + 8],
    a21 = a[ao + 9],
    a22 = a[ao + 10],
    a23 = a[ao + 11];
  const a30 = a[ao + 12],
    a31 = a[ao + 13],
    a32 = a[ao + 14],
    a33 = a[ao + 15];
  for (let c = 0; c < 16; c += 4) {
    const b0 = b[bo + c],
      b1 = b[bo + c + 1],
      b2 = b[bo + c + 2],
      b3 = b[bo + c + 3];
    out[o + c] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[o + c + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[o + c + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[o + c + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  }
  return out;
}

/**
 * Writes the inverse of the matrix at `a[ao..ao+16)` into `out[o..o+16)`.
 * @param {Float32Array|number[]} out
 * @param {number} o
 * @param {ArrayLike<number>} a
 * @param {number} ao
 * @returns {boolean} `false` if the matrix is singular, in which case `out` is untouched.
 */
export function invertAt(out, o, a, ao) {
  const a00 = a[ao],
    a01 = a[ao + 1],
    a02 = a[ao + 2],
    a03 = a[ao + 3];
  const a10 = a[ao + 4],
    a11 = a[ao + 5],
    a12 = a[ao + 6],
    a13 = a[ao + 7];
  const a20 = a[ao + 8],
    a21 = a[ao + 9],
    a22 = a[ao + 10],
    a23 = a[ao + 11];
  const a30 = a[ao + 12],
    a31 = a[ao + 13],
    a32 = a[ao + 14],
    a33 = a[ao + 15];
  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (det === 0) return false;
  const inv = 1 / det;
  out[o] = (a11 * b11 - a12 * b10 + a13 * b09) * inv;
  out[o + 1] = (a02 * b10 - a01 * b11 - a03 * b09) * inv;
  out[o + 2] = (a31 * b05 - a32 * b04 + a33 * b03) * inv;
  out[o + 3] = (a22 * b04 - a21 * b05 - a23 * b03) * inv;
  out[o + 4] = (a12 * b08 - a10 * b11 - a13 * b07) * inv;
  out[o + 5] = (a00 * b11 - a02 * b08 + a03 * b07) * inv;
  out[o + 6] = (a32 * b02 - a30 * b05 - a33 * b01) * inv;
  out[o + 7] = (a20 * b05 - a22 * b02 + a23 * b01) * inv;
  out[o + 8] = (a10 * b10 - a11 * b08 + a13 * b06) * inv;
  out[o + 9] = (a01 * b08 - a00 * b10 - a03 * b06) * inv;
  out[o + 10] = (a30 * b04 - a31 * b02 + a33 * b00) * inv;
  out[o + 11] = (a21 * b02 - a20 * b04 - a23 * b00) * inv;
  out[o + 12] = (a11 * b07 - a10 * b09 - a12 * b06) * inv;
  out[o + 13] = (a00 * b09 - a01 * b07 + a02 * b06) * inv;
  out[o + 14] = (a31 * b01 - a30 * b03 - a32 * b00) * inv;
  out[o + 15] = (a20 * b03 - a21 * b01 + a22 * b00) * inv;
  return true;
}
