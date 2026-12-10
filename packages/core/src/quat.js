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
