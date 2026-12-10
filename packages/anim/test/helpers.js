import { expect } from 'vitest';

/**
 * Asserts two numeric arrays are element-wise equal within `eps`.
 * @param {ArrayLike<number>} actual
 * @param {ArrayLike<number>} expected
 * @param {number} [eps]
 */
export function expectClose(actual, expected, eps = 1e-6) {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < expected.length; i++) {
    if (Math.abs(actual[i] - expected[i]) > eps) {
      expect.fail(
        `index ${i}: expected ${expected[i]}, got ${actual[i]}\n` +
          `actual:   [${Array.from(actual).join(', ')}]\n` +
          `expected: [${Array.from(expected).join(', ')}]`,
      );
    }
  }
}

/**
 * Deterministic pseudo-random numbers in [0, 1) (mulberry32).
 * @param {number} seed
 * @returns {() => number}
 */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
