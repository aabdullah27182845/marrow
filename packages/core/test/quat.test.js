import { describe, expect, it } from 'vitest';
import { quat } from '@marrowjs/core';
import { expectClose } from './helpers.js';

const S = Math.SQRT1_2;
const QX90 = [S, 0, 0, S];
const QY90 = [0, S, 0, S];
const QZ90 = [0, 0, S, S];

describe('quat', () => {
  it('create returns the identity as Float32Array(4)', () => {
    const q = quat.create();
    expect(q).toBeInstanceOf(Float32Array);
    expectClose(q, [0, 0, 0, 1]);
  });

  it('set and copy', () => {
    const q = [0, 0, 0, 0];
    expect(quat.set(q, 1, 2, 3, 4)).toEqual([1, 2, 3, 4]);
    const dst = quat.create();
    expect(quat.copy(dst, q)).toBe(dst);
    expectClose(dst, [1, 2, 3, 4]);
  });

  it('multiply composes rotations right to left', () => {
    // 90° about X, then 90° about Z, is 120° about (1, 1, 1).
    const q = quat.multiply([0, 0, 0, 0], QZ90, QX90);
    expectClose(q, [0.5, 0.5, 0.5, 0.5]);
    expectClose(quat.rotateVec3([0, 0, 0], q, [1, 0, 0]), [0, 1, 0]);
    expectClose(quat.rotateVec3([0, 0, 0], q, [0, 1, 0]), [0, 0, 1]);
  });

  it('multiply tolerates aliasing', () => {
    const a = QZ90.slice();
    quat.multiply(a, a, QX90);
    expectClose(a, [0.5, 0.5, 0.5, 0.5]);
  });

  it('invert divides the conjugate by the squared length', () => {
    expectClose(quat.invert([0, 0, 0, 0], [1, 2, 3, 4]), [-1 / 30, -2 / 30, -3 / 30, 4 / 30]);
    const q = [0.5, 0.5, 0.5, 0.5];
    const inv = quat.invert([0, 0, 0, 0], q);
    expectClose(quat.multiply([0, 0, 0, 0], q, inv), [0, 0, 0, 1]);
    expect(quat.invert([9, 9, 9, 9], [0, 0, 0, 0])).toEqual([-0, -0, -0, 0]);
  });

  it('normalize scales to unit length; zero becomes identity', () => {
    expectClose(quat.normalize([0, 0, 0, 0], [0, 0, 3, 4]), [0, 0, 0.6, 0.8]);
    expect(quat.normalize([9, 9, 9, 9], [0, 0, 0, 0])).toEqual([0, 0, 0, 1]);
  });

  it('slerp hits the endpoints and the halfway rotation', () => {
    const id = [0, 0, 0, 1];
    expectClose(quat.slerp([0, 0, 0, 0], id, QZ90, 0), id);
    expectClose(quat.slerp([0, 0, 0, 0], id, QZ90, 1), QZ90);
    const half = Math.PI / 8;
    expectClose(quat.slerp([0, 0, 0, 0], id, QZ90, 0.5), [0, 0, Math.sin(half), Math.cos(half)]);
  });

  it('slerp takes the shortest path when the inputs are in opposite hemispheres', () => {
    const negQZ90 = QZ90.map((v) => -v);
    const half = Math.PI / 8;
    expectClose(quat.slerp([0, 0, 0, 0], [0, 0, 0, 1], negQZ90, 0.5), [
      0,
      0,
      Math.sin(half),
      Math.cos(half),
    ]);
  });

  it('slerp falls back to normalised lerp for nearly identical inputs', () => {
    const b = quat.fromAxisAngle([0, 0, 0, 0], [0, 1, 0], 1e-4);
    const out = quat.slerp([0, 0, 0, 0], [0, 0, 0, 1], b, 0.5);
    expectClose(out, quat.fromAxisAngle([0, 0, 0, 0], [0, 1, 0], 5e-5), 1e-7);
  });

  it('fromAxisAngle', () => {
    expectClose(quat.fromAxisAngle([0, 0, 0, 0], [1, 0, 0], Math.PI / 2), QX90);
    expectClose(quat.fromAxisAngle([0, 0, 0, 0], [0, 1, 0], Math.PI), [0, 1, 0, 0]);
  });

  it('fromEuler matches hand values', () => {
    expectClose(quat.fromEuler([0, 0, 0, 0], Math.PI / 2, 0, 0), QX90);
    expectClose(quat.fromEuler([0, 0, 0, 0], 0, Math.PI / 2, 0), QY90);
    expectClose(quat.fromEuler([0, 0, 0, 0], 0, 0, Math.PI / 2), QZ90);
  });

  it.each(['XYZ', 'XZY', 'YXZ', 'YZX', 'ZXY', 'ZYX'])(
    'fromEuler order %s equals the product of axis rotations in that order',
    (order) => {
      const angles = { X: 0.3, Y: -1.1, Z: 2.2 };
      const axes = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
      const expected = [0, 0, 0, 1];
      for (const axis of order) {
        const q = quat.fromAxisAngle([0, 0, 0, 0], axes[axis], angles[axis]);
        quat.multiply(expected, expected, q);
      }
      const actual = quat.fromEuler([0, 0, 0, 0], angles.X, angles.Y, angles.Z, order);
      expectClose(actual, expected);
    },
  );

  it('fromEuler rejects unknown orders', () => {
    expect(() => quat.fromEuler([0, 0, 0, 0], 0, 0, 0, 'XXY')).toThrow(/unknown order "XXY"/);
  });

  it('toAxisAngle recovers the axis and angle', () => {
    const axis = [0, 0, 0];
    const q = quat.fromAxisAngle([0, 0, 0, 0], [0, 0.6, 0.8], 1.2);
    expect(quat.toAxisAngle(axis, q)).toBeCloseTo(1.2, 6);
    expectClose(axis, [0, 0.6, 0.8]);
    expect(quat.toAxisAngle(axis, [0, 0, 0, 1])).toBe(0);
    expect(axis).toEqual([1, 0, 0]);
  });

  it('rotateVec3 rotates and tolerates aliasing', () => {
    expectClose(quat.rotateVec3([0, 0, 0], QZ90, [1, 0, 0]), [0, 1, 0]);
    expectClose(quat.rotateVec3([0, 0, 0], QX90, [0, 1, 0]), [0, 0, 1]);
    const v = [0, 0, 2];
    quat.rotateVec3(v, QY90, v);
    expectClose(v, [2, 0, 0]);
  });

  it('fromUnitVectors finds the shortest rotation', () => {
    expectClose(quat.fromUnitVectors([0, 0, 0, 0], [1, 0, 0], [0, 1, 0]), QZ90);
    expectClose(quat.fromUnitVectors([0, 0, 0, 0], [0, 1, 0], [0, 1, 0]), [0, 0, 0, 1]);
  });

  it.each([
    [
      [1, 0, 0],
      [-1, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 0, -1],
    ],
    [
      [0, 1, 0],
      [0, -1, 0],
    ],
  ])('fromUnitVectors handles opposite vectors %j -> %j', (from, to) => {
    const q = quat.fromUnitVectors([0, 0, 0, 0], from, to);
    expectClose(quat.rotateVec3([0, 0, 0], q, from), to);
    expect(Math.hypot(...q)).toBeCloseTo(1, 6);
    expect(q[3]).toBeCloseTo(0, 6);
  });
});
