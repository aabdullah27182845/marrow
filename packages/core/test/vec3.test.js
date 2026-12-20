import { describe, expect, it } from 'vitest';
import { vec3 } from '@marrowjs/core';
import { expectClose } from './helpers.js';

describe('vec3', () => {
  it('create returns a zero Float32Array(3)', () => {
    const v = vec3.create();
    expect(v).toBeInstanceOf(Float32Array);
    expectClose(v, [0, 0, 0]);
  });

  it('set and copy write components and return out', () => {
    const out = vec3.create();
    expect(vec3.set(out, 1, 2, 3)).toBe(out);
    expectClose(out, [1, 2, 3]);
    const dst = [0, 0, 0];
    expect(vec3.copy(dst, out)).toBe(dst);
    expect(dst).toEqual([1, 2, 3]);
  });

  it('add, sub and scale', () => {
    const out = [0, 0, 0];
    expect(vec3.add(out, [1, 2, 3], [4, 5, 6])).toEqual([5, 7, 9]);
    expect(vec3.sub(out, [1, 2, 3], [4, 6, 8])).toEqual([-3, -4, -5]);
    expect(vec3.scale(out, [1, -2, 3], 2)).toEqual([2, -4, 6]);
  });

  it('dot and length', () => {
    expect(vec3.dot([1, 2, 3], [4, -5, 6])).toBe(12);
    expect(vec3.length([2, 3, 6])).toBe(7);
  });

  it('cross follows the right-hand rule and tolerates aliasing', () => {
    expect(vec3.cross([0, 0, 0], [1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(vec3.cross([0, 0, 0], [1, 2, 3], [4, 5, 6])).toEqual([-3, 6, -3]);
    const a = [1, 2, 3];
    vec3.cross(a, a, [4, 5, 6]);
    expect(a).toEqual([-3, 6, -3]);
  });

  it('normalize scales to unit length and keeps zero vectors at zero', () => {
    expectClose(vec3.normalize([0, 0, 0], [3, 0, 4]), [0.6, 0, 0.8]);
    expect(vec3.normalize([9, 9, 9], [0, 0, 0])).toEqual([0, 0, 0]);
  });

  it('lerp interpolates linearly', () => {
    const a = [0, 10, -2];
    const b = [4, 20, 2];
    expect(vec3.lerp([0, 0, 0], a, b, 0)).toEqual(a);
    expect(vec3.lerp([0, 0, 0], a, b, 1)).toEqual(b);
    expect(vec3.lerp([0, 0, 0], a, b, 0.25)).toEqual([1, 12.5, -1]);
  });
});
