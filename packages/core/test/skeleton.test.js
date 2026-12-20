import { describe, expect, it } from 'vitest';
import { createSkeleton } from '@marrowjs/core';
import { expectClose } from './helpers.js';

const S = Math.SQRT1_2;

/** Two-bone chain: root at the origin, child one metre up. */
function chainData(overrides = {}) {
  return {
    names: ['root', 'child'],
    parents: [-1, 0],
    bindTranslations: [0, 0, 0, 0, 1, 0],
    bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
    ...overrides,
  };
}

describe('createSkeleton', () => {
  it('stores typed copies of the input and defaults scales to one', () => {
    const data = chainData();
    const sk = createSkeleton(data);
    expect(sk.boneCount).toBe(2);
    expect(sk.names).toEqual(['root', 'child']);
    expect(sk.parents).toBeInstanceOf(Int16Array);
    expect(Array.from(sk.parents)).toEqual([-1, 0]);
    expect(sk.bindTranslations).toBeInstanceOf(Float32Array);
    expect(sk.bindRotations).toBeInstanceOf(Float32Array);
    expectClose(sk.bindScales, [1, 1, 1, 1, 1, 1]);

    data.bindTranslations[4] = 99;
    data.names[0] = 'renamed';
    expect(sk.bindTranslations[4]).toBe(1);
    expect(sk.names[0]).toBe('root');
  });

  it('is frozen', () => {
    const sk = createSkeleton(chainData());
    expect(Object.isFrozen(sk)).toBe(true);
    expect(Object.isFrozen(sk.names)).toBe(true);
  });

  it('indexOf finds bones by name and returns -1 when missing', () => {
    const sk = createSkeleton(chainData());
    expect(sk.indexOf('root')).toBe(0);
    expect(sk.indexOf('child')).toBe(1);
    expect(sk.indexOf('nope')).toBe(-1);
  });

  it('computes inverse bind matrices from the bind pose', () => {
    const sk = createSkeleton(
      chainData({
        bindTranslations: [1, 0, 0, 0, 2, 0],
        bindRotations: [0, 0, S, S, 0, 0, 0, 1],
      }),
    );
    // Root: translate (1,0,0) then rotate 90° about Z. Inverse rotates -90° and translates back.
    expectClose(sk.inverseBind.subarray(0, 16), [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1]);
    // Child world position is (1,0,0) + Rz90 * (0,2,0) = (-1,0,0), rotation Rz90.
    expectClose(
      sk.inverseBind.subarray(16, 32),
      [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1],
    );
  });

  it('uses supplied inverse bind matrices verbatim', () => {
    const inverseBind = new Float32Array(32).map((_, i) => i);
    const sk = createSkeleton(chainData({ inverseBind }));
    expect(Array.from(sk.inverseBind)).toEqual(Array.from(inverseBind));
    expect(sk.inverseBind).not.toBe(inverseBind);
  });

  it('accepts several roots', () => {
    const sk = createSkeleton(chainData({ parents: [-1, -1] }));
    expect(Array.from(sk.parents)).toEqual([-1, -1]);
  });

  it('rejects unsorted parents with a clear message', () => {
    const data = {
      names: ['a', 'b', 'c'],
      parents: [-1, 2, 0],
      bindTranslations: new Array(9).fill(0),
      bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
    };
    expect(() => createSkeleton(data)).toThrow(/parents\[i\] < i.*bone 1 "b" has parent 2/);
  });

  it.each([
    ['a self parent', [-1, 1]],
    ['a parent below -1', [-1, -2]],
    ['a fractional parent', [-1, 0.5]],
  ])('rejects %s', (_label, parents) => {
    expect(() => createSkeleton(chainData({ parents }))).toThrow(/parents\[i\] < i/);
  });

  it.each([
    ['parents', { parents: [-1] }, /parents must have length 2, got 1/],
    ['bindTranslations', { bindTranslations: [0, 0, 0] }, /bindTranslations must have length 6/],
    [
      'bindRotations',
      { bindRotations: undefined },
      /bindRotations must have length 8, got nothing/,
    ],
    ['bindScales', { bindScales: [1, 1, 1] }, /bindScales must have length 6/],
    ['inverseBind', { inverseBind: new Float32Array(16) }, /inverseBind must have length 32/],
  ])('rejects a wrong-length %s', (_label, overrides, message) => {
    expect(() => createSkeleton(chainData(overrides))).toThrow(message);
  });

  it('rejects bad names', () => {
    expect(() => createSkeleton(chainData({ names: [] }))).toThrow(/non-empty array/);
    expect(() => createSkeleton(chainData({ names: 'root' }))).toThrow(/non-empty array/);
    expect(() => createSkeleton(chainData({ names: ['a', 'a'] }))).toThrow(
      /duplicate bone name "a" at index 1/,
    );
    expect(() => createSkeleton(chainData({ names: ['a', 7] }))).toThrow(
      /names\[1\] must be a string/,
    );
  });

  it('rejects more bones than Int16Array can index', () => {
    const names = Array.from({ length: 32768 }, (_, i) => `b${i}`);
    expect(() => createSkeleton({ ...chainData(), names })).toThrow(/at most 32767 bones/);
  });

  it('rejects a singular bind pose', () => {
    expect(() => createSkeleton(chainData({ bindScales: [1, 1, 1, 0, 1, 1] }))).toThrow(
      /bind matrix of bone 1 "child" is singular/,
    );
  });
});
