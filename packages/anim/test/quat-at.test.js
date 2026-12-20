import { describe, it } from 'vitest';
import { quat } from '@marrowjs/core';
import { conjMulAt, mulAt, normalizeAt, rotateAt, worldRotations } from '../src/quat-at.js';
import { expectClose } from './helpers.js';

const a = quat.normalize([0, 0, 0, 0], [0.3, -0.2, 0.5, 0.8]);
const b = quat.normalize([0, 0, 0, 0], [-0.6, 0.1, 0.2, 0.7]);

describe('quaternion kernels at offsets', () => {
  it('multiply, with and without conjugating the first input, at any offset', () => {
    const packed = new Float64Array([9, ...a, ...b]);
    const out = new Float64Array(6);
    mulAt(out, 2, packed, 1, packed, 5);
    expectClose(out.subarray(2), quat.multiply([0, 0, 0, 0], a, b), 1e-12);
    conjMulAt(out, 2, packed, 1, packed, 5);
    expectClose(
      out.subarray(2),
      quat.multiply([0, 0, 0, 0], quat.invert([0, 0, 0, 0], a), b),
      1e-12,
    );
  });

  it('normalise in place, turning a zero quaternion into the identity', () => {
    const q = new Float64Array([0, 0, 3, 4, 0, 0, 0, 0]);
    normalizeAt(q, 0);
    normalizeAt(q, 4);
    expectClose(q, [0, 0, 0.6, 0.8, 0, 0, 0, 1], 1e-12);
  });

  it('rotate a vector by a quaternion or its inverse, in place', () => {
    const v = new Float64Array([1, 2, 3]);
    rotateAt(v, 0, a, 0, v, 0, false);
    expectClose(v, quat.rotateVec3([0, 0, 0], a, [1, 2, 3]), 1e-12);
    rotateAt(v, 0, a, 0, v, 0, true);
    expectClose(v, [1, 2, 3], 1e-12);
  });

  it('accumulate world rotations down a hierarchy', () => {
    const out = new Float64Array(12);
    worldRotations([-1, 0, 1], [...a, ...b, ...a], out);
    const ab = quat.multiply([0, 0, 0, 0], a, b);
    expectClose(out.subarray(4, 8), ab, 1e-12);
    expectClose(out.subarray(8), quat.multiply([0, 0, 0, 0], ab, a), 1e-12);
  });
});
