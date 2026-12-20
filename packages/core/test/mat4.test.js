import { describe, expect, it } from 'vitest';
import { mat4, quat } from '@marrowjs/core';
import { expectClose, expectSameRotation } from './helpers.js';

const S = Math.SQRT1_2;
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const T123 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1];
const S234 = [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 0, 0, 0, 1];

describe('mat4', () => {
  it('create returns an identity Float32Array(16)', () => {
    const m = mat4.create();
    expect(m).toBeInstanceOf(Float32Array);
    expectClose(m, I);
  });

  it('identity overwrites every element', () => {
    const m = new Array(16).fill(7);
    expect(mat4.identity(m)).toEqual(I);
  });

  it('multiply applies b first, then a (column-major)', () => {
    expectClose(
      mat4.multiply(mat4.create(), T123, S234),
      [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 1, 2, 3, 1],
    );
    expectClose(
      mat4.multiply(mat4.create(), S234, T123),
      [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 2, 6, 12, 1],
    );
  });

  it('multiply tolerates aliasing with either input', () => {
    const a = T123.slice();
    mat4.multiply(a, a, S234);
    expectClose(a, [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 1, 2, 3, 1]);
    const b = T123.slice();
    mat4.multiply(b, S234, b);
    expectClose(b, [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 2, 6, 12, 1]);
  });

  it('invert undoes a translate-scale matrix', () => {
    const m = mat4.multiply(mat4.create(), T123, S234);
    const inv = mat4.invert(mat4.create(), m);
    expectClose(inv, [0.5, 0, 0, 0, 0, 1 / 3, 0, 0, 0, 0, 0.25, 0, -0.5, -2 / 3, -0.75, 1]);
    expectClose(mat4.multiply(mat4.create(), m, inv), I);
  });

  it('invert returns null for a singular matrix and leaves out untouched', () => {
    const out = new Array(16).fill(5);
    expect(mat4.invert(out, new Array(16).fill(0))).toBeNull();
    expect(out).toEqual(new Array(16).fill(5));
  });

  it('compose builds T * R * S', () => {
    const m = mat4.compose(mat4.create(), [1, 2, 3], [0, 0, S, S], [2, 2, 2]);
    expectClose(m, [0, 2, 0, 0, -2, 0, 0, 0, 0, 0, 2, 0, 1, 2, 3, 1]);
  });

  it('compose equals the product of translation, rotation and scale matrices', () => {
    const q = quat.normalize([0, 0, 0, 0], [0.1, -0.7, 0.3, 0.6]);
    const t = [0.5, -1, 2];
    const s = [1.5, 0.5, 2];
    const T = mat4.compose(mat4.create(), t, [0, 0, 0, 1], [1, 1, 1]);
    const R = mat4.compose(mat4.create(), [0, 0, 0], q, [1, 1, 1]);
    const Sc = mat4.compose(mat4.create(), [0, 0, 0], [0, 0, 0, 1], s);
    const expected = mat4.multiply(mat4.create(), T, mat4.multiply(mat4.create(), R, Sc));
    expectClose(mat4.compose(mat4.create(), t, q, s), expected);
  });

  it.each([
    ['trace > 0', [0.1, -0.7, 0.3, 0.6]],
    ['X dominant', [1, 0.1, 0.05, 0]],
    ['Y dominant', [0.1, 1, 0.05, 0]],
    ['Z dominant', [0.05, 0.1, 1, 0]],
  ])('decompose inverts compose (%s)', (_label, raw) => {
    const q = quat.normalize([0, 0, 0, 0], raw);
    const t = [3, -2, 1];
    const s = [1.5, 0.5, 2];
    const m = mat4.compose(mat4.create(), t, q, s);
    const outT = [0, 0, 0];
    const outQ = [0, 0, 0, 0];
    const outS = [0, 0, 0];
    expect(mat4.decompose(outT, outQ, outS, m)).toBe(outQ);
    expectClose(outT, t);
    expectClose(outS, s, 1e-6);
    expectSameRotation(outQ, q, 1e-6);
  });

  it('decompose represents a mirror as a negative X scale', () => {
    const q = quat.normalize([0, 0, 0, 0], [0.2, 0.4, -0.1, 0.9]);
    const m = mat4.compose(mat4.create(), [0, 0, 0], q, [-1, 2, 3]);
    const outQ = [0, 0, 0, 0];
    const outS = [0, 0, 0];
    mat4.decompose([0, 0, 0], outQ, outS, m);
    expectClose(outS, [-1, 2, 3], 1e-6);
    expectSameRotation(outQ, q, 1e-6);
  });

  it('decompose survives a zero scale axis', () => {
    const outS = [0, 0, 0];
    const outQ = [0, 0, 0, 0];
    mat4.decompose(
      [0, 0, 0],
      outQ,
      outS,
      mat4.compose(mat4.create(), [0, 0, 0], [0, 0, 0, 1], [1, 0, 1]),
    );
    expect(outS).toEqual([1, 0, 1]);
    expect(outQ.every(Number.isFinite)).toBe(true);
  });
});
