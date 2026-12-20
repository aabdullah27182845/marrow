import { describe, expect, it } from 'vitest';
import { quat } from '@marrowjs/core';
import {
  ANGLE,
  axisAngleAt,
  directionAt,
  fromToAt,
  LENGTH,
  mulAt,
  normalizeQuatAt,
  rotateAt,
  scalars,
} from '../src/quat-ops.js';

const close = (actual, expected, digits = 12) =>
  expected.forEach((x, i) => expect(actual[i]).toBeCloseTo(x, digits));

describe('quat-ops kernels', () => {
  it('multiply at offsets like the core quaternion product', () => {
    const a = quat.normalize(quat.create(), [0.1, 0.2, 0.3, 0.9]);
    const b = quat.normalize(quat.create(), [-0.4, 0.1, 0.2, 0.8]);
    const buf = new Float64Array(12);
    buf.set(a, 1);
    buf.set(b, 5);
    mulAt(buf, 1, buf, 1, buf, 5);
    close(buf.subarray(1, 5), quat.multiply(quat.create(), a, b), 6);
  });

  it('normalize a zero quaternion to the identity', () => {
    const q = new Float64Array(4);
    normalizeQuatAt(q, 0);
    expect(Array.from(q)).toEqual([0, 0, 0, 1]);
  });

  it('build rotations from an angle in the scalar slot', () => {
    const q = new Float64Array(4);
    scalars[ANGLE] = Math.PI / 2;
    axisAngleAt(q, 0, [0, 0, 1], 0);
    const v = new Float64Array(3);
    rotateAt(v, 0, q, 0, [1, 0, 0], 0);
    close(v, [0, 1, 0]);
  });

  it('report direction and distance, or false for coinciding points', () => {
    const out = new Float64Array(3);
    expect(directionAt(out, 0, [1, 1, 1], 0, [1, 4, 5], 0)).toBe(true);
    close(out, [0, 0.6, 0.8]);
    expect(scalars[LENGTH]).toBe(5);
    expect(directionAt(out, 0, [1, 1, 1], 0, [1, 1, 1], 0)).toBe(false);
    expect(scalars[LENGTH]).toBe(0);
  });

  it.each([
    [
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
    ],
    [
      [1, 0, 0],
      [-1, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, -1, 0],
    ],
    [
      [0.6, 0.8, 0],
      [-0.6, -0.8, 0],
    ],
  ])('take %j onto %j along the shortest arc', (from, to) => {
    const q = new Float64Array(4);
    fromToAt(q, 0, from, 0, to, 0);
    const v = new Float64Array(3);
    rotateAt(v, 0, q, 0, from, 0);
    close(v, to);
    expect(Math.hypot(...q)).toBeCloseTo(1, 12);
  });
});
