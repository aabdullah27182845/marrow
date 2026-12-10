// @ts-check
import { ANGLE, axisAngleAt, conjAt, mulAt, normalizeQuatAt, scalars } from './quat-ops.js';

/**
 * A joint limit. Limits apply to a bone's rotation relative to its bind rotation, measured in the
 * bone's own bind frame: with `local = bind * r`, the constraint restricts `r`.
 * @typedef {{
 *   readonly type: 'hinge' | 'ball' | 'twist',
 *   readonly axis: Float64Array,
 *   readonly min: number,
 *   readonly max: number,
 * }} Constraint
 */

/** @typedef {Constraint | readonly Constraint[] | null | undefined} ConstraintEntry */

const Y_AXIS = [0, 1, 0];

/**
 * Hinge: the bone may only rotate about `axis`, by an angle in `[min, max]`.
 * @param {{ axis: ArrayLike<number>, min?: number, max?: number }} options `axis` is in the bone's
 *   bind frame. Angles are radians within `[-PI, PI]`; defaults allow a full turn.
 * @returns {Constraint}
 */
export function hingeConstraint({ axis, min = -Math.PI, max = Math.PI }) {
  return create('hinge', axis, min, max);
}

/**
 * Ball and socket: the bone's `axis` may swing at most `maxAngle` away from its bind direction.
 * Twist about the axis is free; combine with {@link twistConstraint} to limit it.
 * @param {{ maxAngle: number, axis?: ArrayLike<number> }} options `axis` is the direction the bone
 *   points in its bind frame. Defaults to +Y, the glTF and Blender bone convention.
 * @returns {Constraint}
 */
export function ballConstraint({ maxAngle, axis = Y_AXIS }) {
  if (!(maxAngle >= 0 && maxAngle <= Math.PI)) {
    throw new RangeError(`ballConstraint: maxAngle must be in [0, PI], got ${maxAngle}`);
  }
  return create('ball', axis, 0, maxAngle);
}

/**
 * Twist: limits rotation about `axis` to `[min, max]` and leaves swing free.
 * @param {{ axis?: ArrayLike<number>, min: number, max: number }} options `axis` defaults to +Y.
 *   Angles are radians within `[-PI, PI]`.
 * @returns {Constraint}
 */
export function twistConstraint({ axis = Y_AXIS, min, max }) {
  return create('twist', axis, min, max);
}

/**
 * @param {'hinge' | 'ball' | 'twist'} type
 * @param {ArrayLike<number>} axis
 * @param {number} min
 * @param {number} max
 * @returns {Constraint}
 */
function create(type, axis, min, max) {
  const name = `${type}Constraint`;
  if (!axis || axis.length !== 3) throw new TypeError(`${name}: axis must be [x, y, z]`);
  const len = Math.hypot(axis[0], axis[1], axis[2]);
  if (!(len > 0)) throw new RangeError(`${name}: axis must be non-zero`);
  if (!(min >= -Math.PI && max <= Math.PI && min <= max)) {
    throw new RangeError(`${name}: need -PI <= min <= max <= PI, got [${min}, ${max}]`);
  }
  const unit = new Float64Array([axis[0] / len, axis[1] / len, axis[2] / len]);
  return Object.freeze({ type, axis: unit, min, max });
}

// r at 0, twist at 4, swing at 8, temp at 12.
const q = new Float64Array(16);
const swingAxis = new Float64Array(3);

/**
 * Projects the local rotation at `local[lo]` onto the limits in `entry`. Constraints in an array
 * apply in order.
 * @param {ConstraintEntry} entry
 * @param {ArrayLike<number>} bind Bind rotations of the skeleton.
 * @param {number} bo Offset of this bone's bind rotation.
 * @param {Float64Array} local
 * @param {number} lo
 */
export function constrainAt(entry, bind, bo, local, lo) {
  if (!entry) return;
  conjAt(q, 0, bind, bo);
  mulAt(q, 0, q, 0, local, lo);
  if (Array.isArray(entry)) {
    for (let i = 0; i < entry.length; i++) apply(entry[i]);
  } else {
    apply(/** @type {Constraint} */ (entry));
  }
  mulAt(local, lo, bind, bo, q, 0);
  normalizeQuatAt(local, lo);
}

/**
 * Splits `r` at `q[0]` into swing (at 8) and twist (at 4) with `r = swing * twist`. The twist
 * angle, in `[-PI, PI]`, goes to `scalars[ANGLE]`.
 * @param {Float64Array} axis
 */
function decompose(axis) {
  const d = q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2];
  const sign = q[3] < 0 ? -1 : 1;
  q[4] = axis[0] * d * sign;
  q[5] = axis[1] * d * sign;
  q[6] = axis[2] * d * sign;
  q[7] = q[3] * sign;
  normalizeQuatAt(q, 4);
  scalars[ANGLE] = 2 * Math.atan2(q[4] * axis[0] + q[5] * axis[1] + q[6] * axis[2], q[7]);
  conjAt(q, 12, q, 4);
  mulAt(q, 8, q, 0, q, 12);
}

/** @param {Constraint} c */
function apply(c) {
  decompose(c.axis);
  if (c.type === 'ball') {
    if (q[11] < 0) {
      q[8] = -q[8];
      q[9] = -q[9];
      q[10] = -q[10];
      q[11] = -q[11];
    }
    const s = Math.sqrt(q[8] * q[8] + q[9] * q[9] + q[10] * q[10]);
    if (2 * Math.atan2(s, q[11]) <= c.max) return;
    swingAxis[0] = q[8] / s;
    swingAxis[1] = q[9] / s;
    swingAxis[2] = q[10] / s;
    scalars[ANGLE] = c.max;
    axisAngleAt(q, 8, swingAxis, 0);
    mulAt(q, 0, q, 8, q, 4);
    return;
  }
  const angle = scalars[ANGLE];
  const clamped = angle < c.min ? c.min : angle > c.max ? c.max : angle;
  if (c.type === 'hinge') {
    scalars[ANGLE] = clamped;
    axisAngleAt(q, 0, c.axis, 0);
  } else if (clamped !== angle) {
    scalars[ANGLE] = clamped;
    axisAngleAt(q, 4, c.axis, 0);
    mulAt(q, 0, q, 8, q, 4);
  }
}
