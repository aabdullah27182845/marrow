// @ts-check
import { composeAt, invertAt, multiplyAt } from './mat4-at.js';

/** @typedef {Float32Array | number[]} Mat4Out */

/**
 * Creates an identity matrix.
 * @returns {Float32Array} A new column-major `Float32Array(16)`.
 */
export function create() {
  return identity(new Float32Array(16));
}

/**
 * Sets a matrix to the identity.
 * @param {Mat4Out} out
 * @returns {Mat4Out} out
 */
export function identity(out) {
  for (let i = 0; i < 16; i++) out[i] = i % 5 === 0 ? 1 : 0;
  return out;
}

/**
 * Matrix product `a * b` (applies `b` first, then `a`). Safe when `out` aliases an input.
 * @param {Mat4Out} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @returns {Mat4Out} out
 */
export function multiply(out, a, b) {
  return multiplyAt(out, 0, a, 0, b, 0);
}

/**
 * Inverts a matrix.
 * @param {Mat4Out} out
 * @param {ArrayLike<number>} a
 * @returns {Mat4Out | null} out, or `null` if `a` is singular (then `out` is untouched).
 */
export function invert(out, a) {
  return invertAt(out, 0, a, 0) ? out : null;
}

/**
 * Builds a matrix from translation, rotation and scale: `T * R * S`.
 * @param {Mat4Out} out
 * @param {ArrayLike<number>} t Translation `[x, y, z]`.
 * @param {ArrayLike<number>} q Unit quaternion `[x, y, z, w]`.
 * @param {ArrayLike<number>} s Scale `[x, y, z]`.
 * @returns {Mat4Out} out
 */
export function compose(out, t, q, s) {
  return composeAt(out, 0, t, 0, q, 0, s, 0);
}

/**
 * Splits an affine matrix without shear into translation, rotation and scale. A negative
 * determinant is represented by negating the X scale.
 * @param {Float32Array|number[]} outT Receives the translation.
 * @param {Float32Array|number[]} outQ Receives the unit rotation quaternion.
 * @param {Float32Array|number[]} outS Receives the scale.
 * @param {ArrayLike<number>} m
 * @returns {Float32Array|number[]} outQ
 */
export function decompose(outT, outQ, outS, m) {
  let sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  const det =
    m[0] * (m[5] * m[10] - m[6] * m[9]) -
    m[4] * (m[1] * m[10] - m[2] * m[9]) +
    m[8] * (m[1] * m[6] - m[2] * m[5]);
  if (det < 0) sx = -sx;

  outT[0] = m[12];
  outT[1] = m[13];
  outT[2] = m[14];
  outS[0] = sx;
  outS[1] = sy;
  outS[2] = sz;

  const ix = sx === 0 ? 0 : 1 / sx;
  const iy = sy === 0 ? 0 : 1 / sy;
  const iz = sz === 0 ? 0 : 1 / sz;
  // Rotation matrix entries, rRC = row R, column C.
  const r00 = m[0] * ix,
    r10 = m[1] * ix,
    r20 = m[2] * ix;
  const r01 = m[4] * iy,
    r11 = m[5] * iy,
    r21 = m[6] * iy;
  const r02 = m[8] * iz,
    r12 = m[9] * iz,
    r22 = m[10] * iz;

  const trace = r00 + r11 + r22;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    outQ[3] = 0.25 / s;
    outQ[0] = (r21 - r12) * s;
    outQ[1] = (r02 - r20) * s;
    outQ[2] = (r10 - r01) * s;
  } else if (r00 > r11 && r00 > r22) {
    const s = 2 * Math.sqrt(1 + r00 - r11 - r22);
    outQ[3] = (r21 - r12) / s;
    outQ[0] = 0.25 * s;
    outQ[1] = (r01 + r10) / s;
    outQ[2] = (r02 + r20) / s;
  } else if (r11 > r22) {
    const s = 2 * Math.sqrt(1 + r11 - r00 - r22);
    outQ[3] = (r02 - r20) / s;
    outQ[0] = (r01 + r10) / s;
    outQ[1] = 0.25 * s;
    outQ[2] = (r12 + r21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + r22 - r00 - r11);
    outQ[3] = (r10 - r01) / s;
    outQ[0] = (r02 + r20) / s;
    outQ[1] = (r12 + r21) / s;
    outQ[2] = 0.25 * s;
  }
  return outQ;
}
