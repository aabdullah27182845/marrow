import { describe, expect, it } from 'vitest';
import { skinVertices } from '../src/skinning.js';

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const translateX2 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1];
const rotateZ90 = [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const skin = new Float32Array([...identity, ...translateX2, ...rotateZ90]);

describe('skinVertices', () => {
  it('applies a single fully weighted bone', () => {
    const out = new Float32Array(3);
    const result = skinVertices(
      new Float32Array([1, 0, 0]),
      new Uint16Array([2, 0, 0, 0]),
      new Float32Array([1, 0, 0, 0]),
      skin,
      out,
    );
    expect(result).toBe(out);
    expect(Array.from(out)).toEqual([0, 1, 0]);
  });

  it('blends bones by weight', () => {
    const out = skinVertices(
      new Float32Array([1, 1, 0]),
      new Uint16Array([0, 1, 0, 0]),
      new Float32Array([0.5, 0.5, 0, 0]),
      skin,
      new Float32Array(3),
    );
    expect(Array.from(out)).toEqual([2, 1, 0]);
  });

  it('ignores translation when skinning directions', () => {
    const out = skinVertices(
      new Float32Array([0, 1, 0]),
      new Uint16Array([1, 0, 0, 0]),
      new Float32Array([1, 0, 0, 0]),
      skin,
      new Float32Array(3),
      0,
    );
    expect(Array.from(out)).toEqual([0, 1, 0]);
  });
});
