// @ts-check
// Conversions into and out of quaternions. Re-exported through quat.js.
import { normalize, set } from './quat.js';

/** @typedef {Float32Array | number[]} QuatOut */

const EPSILON = 1e-6;

/**
 * Rotation of `rad` radians around a unit `axis`.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} axis Unit vector.
 * @param {number} rad
 * @returns {QuatOut} out
 */
export function fromAxisAngle(out, axis, rad) {
  const half = rad * 0.5;
  const s = Math.sin(half);
  out[0] = axis[0] * s;
  out[1] = axis[1] * s;
  out[2] = axis[2] * s;
  out[3] = Math.cos(half);
  return out;
}

/**
 * Rotation from Euler angles in radians. `order` names the axes from outermost to innermost,
 * matching Three.js: `'XYZ'` gives `qx * qy * qz`.
 * @param {QuatOut} out
 * @param {number} x Rotation around X.
 * @param {number} y Rotation around Y.
 * @param {number} z Rotation around Z.
 * @param {'XYZ'|'XZY'|'YXZ'|'YZX'|'ZXY'|'ZYX'} [order='XYZ']
 * @returns {QuatOut} out
 */
export function fromEuler(out, x, y, z, order = 'XYZ') {
  const c1 = Math.cos(x / 2),
    c2 = Math.cos(y / 2),
    c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2),
    s2 = Math.sin(y / 2),
    s3 = Math.sin(z / 2);
  const a = s1 * c2 * c3,
    b = c1 * s2 * s3,
    c = c1 * s2 * c3,
    d = s1 * c2 * s3,
    e = c1 * c2 * s3,
    f = s1 * s2 * c3,
    g = c1 * c2 * c3,
    h = s1 * s2 * s3;
  switch (order) {
    case 'XYZ':
      return set(out, a + b, c - d, e + f, g - h);
    case 'YXZ':
      return set(out, a + b, c - d, e - f, g + h);
    case 'ZXY':
      return set(out, a - b, c + d, e + f, g - h);
    case 'ZYX':
      return set(out, a - b, c + d, e - f, g + h);
    case 'YZX':
      return set(out, a + b, c + d, e - f, g - h);
    case 'XZY':
      return set(out, a - b, c - d, e + f, g + h);
    default:
      throw new Error(`quat.fromEuler: unknown order "${order}"`);
  }
}

/**
 * Splits a unit quaternion into a rotation axis and angle. For a near-identity rotation the
 * axis is `[1, 0, 0]`.
 * @param {Float32Array|number[]} outAxis Receives the unit axis.
 * @param {ArrayLike<number>} q Unit quaternion.
 * @returns {number} The angle in radians, in `[0, 2π]`.
 */
export function toAxisAngle(outAxis, q) {
  const w = Math.min(1, Math.max(-1, q[3]));
  const angle = 2 * Math.acos(w);
  const s = Math.sqrt(1 - w * w);
  if (s < EPSILON) {
    outAxis[0] = 1;
    outAxis[1] = 0;
    outAxis[2] = 0;
  } else {
    outAxis[0] = q[0] / s;
    outAxis[1] = q[1] / s;
    outAxis[2] = q[2] / s;
  }
  return angle;
}

/**
 * Shortest rotation that turns unit vector `from` into unit vector `to`.
 * @param {QuatOut} out
 * @param {ArrayLike<number>} from Unit vector.
 * @param {ArrayLike<number>} to Unit vector.
 * @returns {QuatOut} out
 */
export function fromUnitVectors(out, from, to) {
  const r = from[0] * to[0] + from[1] * to[1] + from[2] * to[2] + 1;
  if (r < EPSILON) {
    // Opposite vectors: rotate 180° around any axis perpendicular to `from`.
    if (Math.abs(from[0]) > Math.abs(from[2])) set(out, -from[1], from[0], 0, 0);
    else set(out, 0, -from[2], from[1], 0);
  } else {
    set(
      out,
      from[1] * to[2] - from[2] * to[1],
      from[2] * to[0] - from[0] * to[2],
      from[0] * to[1] - from[1] * to[0],
      r,
    );
  }
  return normalize(out, out);
}
