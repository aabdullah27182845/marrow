// @ts-check
import { computeWorldFromTRS } from './fk.js';
import { invertAt } from './mat4-at.js';

const MAX_BONES = 32767;

/**
 * @typedef {object} Skeleton
 * @property {number} boneCount
 * @property {readonly string[]} names
 * @property {Int16Array} parents Parent index per bone, `-1` for roots. Always `parents[i] < i`.
 * @property {Float32Array} bindTranslations Length `3n`.
 * @property {Float32Array} bindRotations Length `4n`, unit quaternions `[x, y, z, w]`.
 * @property {Float32Array} bindScales Length `3n`.
 * @property {Float32Array} inverseBind Length `16n`, column-major inverse bind matrices.
 * @property {(name: string) => number} indexOf Bone index for a name, or `-1`.
 */

/**
 * @typedef {object} SkeletonData
 * @property {string[]} names Unique bone names.
 * @property {ArrayLike<number>} parents Parent index per bone, `-1` for roots.
 * @property {ArrayLike<number>} bindTranslations Length `3n`.
 * @property {ArrayLike<number>} bindRotations Length `4n`.
 * @property {ArrayLike<number>} [bindScales] Length `3n`. Defaults to ones.
 * @property {ArrayLike<number>} [inverseBind] Length `16n`. Defaults to the inverse of the bind
 *   pose's world matrices. glTF skins supply their own.
 */

/**
 * @param {string} field
 * @param {ArrayLike<number> | undefined} value
 * @param {number} expected
 */
function checkLength(field, value, expected) {
  if (!value || value.length !== expected) {
    const got = value ? value.length : 'nothing';
    throw new Error(`createSkeleton: ${field} must have length ${expected}, got ${got}`);
  }
}

/**
 * Creates an immutable skeleton description. Validates the input and precomputes inverse bind
 * matrices.
 * @param {SkeletonData} data
 * @returns {Skeleton}
 */
export function createSkeleton(data) {
  const { names } = data;
  if (!Array.isArray(names) || names.length === 0) {
    throw new Error('createSkeleton: names must be a non-empty array of strings');
  }
  const n = names.length;
  if (n > MAX_BONES) {
    throw new Error(`createSkeleton: at most ${MAX_BONES} bones are supported, got ${n}`);
  }

  checkLength('parents', data.parents, n);
  checkLength('bindTranslations', data.bindTranslations, 3 * n);
  checkLength('bindRotations', data.bindRotations, 4 * n);
  if (data.bindScales !== undefined) checkLength('bindScales', data.bindScales, 3 * n);
  if (data.inverseBind !== undefined) checkLength('inverseBind', data.inverseBind, 16 * n);

  /** @type {Map<string, number>} */
  const byName = new Map();
  const parents = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const name = names[i];
    if (typeof name !== 'string') {
      throw new Error(`createSkeleton: names[${i}] must be a string`);
    }
    if (byName.has(name)) {
      throw new Error(`createSkeleton: duplicate bone name "${name}" at index ${i}`);
    }
    byName.set(name, i);

    const p = data.parents[i];
    if (!Number.isInteger(p) || p < -1 || p >= i) {
      throw new Error(
        `createSkeleton: bones must be sorted so parents[i] < i (root parent is -1), ` +
          `but bone ${i} "${name}" has parent ${p}`,
      );
    }
    parents[i] = p;
  }

  const bindTranslations = Float32Array.from(data.bindTranslations);
  const bindRotations = Float32Array.from(data.bindRotations);
  const bindScales = data.bindScales
    ? Float32Array.from(data.bindScales)
    : new Float32Array(3 * n).fill(1);

  let inverseBind;
  if (data.inverseBind) {
    inverseBind = Float32Array.from(data.inverseBind);
  } else {
    const world = computeWorldFromTRS(
      parents,
      bindTranslations,
      bindRotations,
      bindScales,
      n,
      new Float32Array(16 * n),
    );
    inverseBind = new Float32Array(16 * n);
    for (let i = 0; i < n; i++) {
      if (!invertAt(inverseBind, i * 16, world, i * 16)) {
        throw new Error(`createSkeleton: bind matrix of bone ${i} "${names[i]}" is singular`);
      }
    }
  }

  return Object.freeze({
    boneCount: n,
    names: Object.freeze(names.slice()),
    parents,
    bindTranslations,
    bindRotations,
    bindScales,
    inverseBind,
    indexOf: (name) => byName.get(name) ?? -1,
  });
}
