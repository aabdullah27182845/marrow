// @ts-check
import { params, TOLERANCE, WEIGHT } from './chain.js';

/**
 * Throws unless `v` is an array-like of three finite numbers.
 * @param {string} caller @param {string} name @param {unknown} v
 */
export function checkVec3(caller, name, v) {
  const a = /** @type {ArrayLike<number>} */ (v);
  if (
    a == null ||
    typeof a !== 'object' ||
    a.length < 3 ||
    !Number.isFinite(a[0]) ||
    !Number.isFinite(a[1]) ||
    !Number.isFinite(a[2])
  ) {
    throw new TypeError(`${caller}: ${name} must be [x, y, z] with finite numbers`);
  }
}

/**
 * Throws unless the weight and tolerance stored in `params` are in range. They are read from
 * there rather than passed, since passing fractions can allocate.
 * @param {string} caller
 */
export function checkSettings(caller) {
  const weight = params[WEIGHT];
  const tolerance = params[TOLERANCE];
  if (!(weight >= 0 && weight <= 1)) {
    throw new RangeError(`${caller}: weight must be in [0, 1], got ${weight}`);
  }
  if (!(tolerance >= 0)) {
    throw new RangeError(`${caller}: tolerance must be non-negative, got ${tolerance}`);
  }
}

/**
 * Throws unless `chain` lists at least two bones and `iterations` is a non-negative integer.
 * @param {string} caller @param {unknown} chain @param {number} iterations
 */
export function checkChain(caller, chain, iterations) {
  const c = /** @type {ArrayLike<number>} */ (chain);
  if (c == null || typeof c !== 'object' || !(c.length >= 2)) {
    throw new TypeError(`${caller}: chain must list at least two bone indices`);
  }
  if (!(Number.isInteger(iterations) && iterations >= 0)) {
    throw new RangeError(`${caller}: iterations must be a non-negative integer`);
  }
}
