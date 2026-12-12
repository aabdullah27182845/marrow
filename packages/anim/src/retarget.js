// @ts-check
import { conjMulAt, mulAt, normalizeAt, rotateAt, worldRotations } from './quat-at.js';

/** @typedef {import('./blend.js').PoseLike} PoseLike */
/**
 * @typedef {object} SkeletonLike
 * @property {number} boneCount
 * @property {readonly string[]} names
 * @property {Int16Array | Int32Array} parents
 * @property {Float32Array} bindTranslations
 * @property {Float32Array} bindRotations
 * @property {Float32Array} bindScales
 * @property {(name: string) => number} indexOf
 */

const IDENTITY = new Float64Array([0, 0, 0, 1]);
const EPSILON = 1e-8;

/**
 * Creates a retargeter that plays poses of one skeleton on another with different proportions,
 * bone names or rest rotations.
 *
 * Rotations transfer in world space: each mapped target bone takes the world rotation its source
 * bone has made away from the source's bind pose, applied to its own bind pose. Limbs therefore
 * point the same way in the world even when the two rigs orient their bones differently, as
 * long as both bind poses are the same stance (both T-pose, for example). Root bones (mapped
 * bones with no mapped ancestor) also take the source's translation away from its bind pose,
 * scaled by the ratio of the two bones' bind offsets, so a character twice as tall moves twice
 * as far. Other bones keep their own bind translations, which preserves the target's
 * proportions. Scales transfer as ratios of the bind scales. Unmapped target bones are written
 * with their bind transform.
 * @param {SkeletonLike} source
 * @param {SkeletonLike} target
 * @param {Record<string, string>} boneMap Source bone name to target bone name, for example from
 *   `autoBoneMap`.
 */
export function createRetargeter(source, target, boneMap) {
  const where = 'createRetargeter';
  if (boneMap === null || typeof boneMap !== 'object') {
    throw new Error(`${where}: boneMap must be an object of source to target bone names`);
  }
  const ns = source.boneCount;
  const nt = target.boneCount;
  const sourceOf = new Int32Array(nt).fill(-1);
  for (const [from, to] of Object.entries(boneMap)) {
    const s = source.indexOf(from);
    const t = target.indexOf(to);
    if (s < 0) throw new Error(`${where}: boneMap names an unknown source bone "${from}"`);
    if (t < 0) throw new Error(`${where}: boneMap names an unknown target bone "${to}"`);
    if (sourceOf[t] >= 0) {
      throw new Error(`${where}: target bone "${to}" is mapped from more than one source bone`);
    }
    sourceOf[t] = s;
  }

  const sourceBindWorld = new Float64Array(4 * ns);
  const targetBindWorld = new Float64Array(4 * nt);
  worldRotations(source.parents, source.bindRotations, sourceBindWorld);
  worldRotations(target.parents, target.bindRotations, targetBindWorld);

  // For a mapped bone, target world = source world * correction.
  const correction = new Float64Array(4 * nt);
  const isRoot = new Uint8Array(nt);
  const ratio = new Float64Array(nt);
  let sourceLength = 0;
  let targetLength = 0;
  for (let t = 0; t < nt; t++) {
    const s = sourceOf[t];
    if (s < 0) continue;
    conjMulAt(correction, t * 4, sourceBindWorld, s * 4, targetBindWorld, t * 4);
    normalizeAt(correction, t * 4);
    let ancestor = target.parents[t];
    while (ancestor >= 0 && sourceOf[ancestor] < 0) ancestor = target.parents[ancestor];
    isRoot[t] = ancestor < 0 ? 1 : 0;
    ratio[t] =
      offsetLength(source, s) > EPSILON ? offsetLength(target, t) / offsetLength(source, s) : -1;
    if (!isRoot[t]) {
      sourceLength += offsetLength(source, s);
      targetLength += offsetLength(target, t);
    }
  }
  // Roots with no offset of their own fall back to the skeletons' overall size ratio.
  const overall = sourceLength > EPSILON ? targetLength / sourceLength : 1;
  for (let t = 0; t < nt; t++) if (ratio[t] < 0) ratio[t] = overall;

  const sourceWorld = new Float64Array(4 * ns);
  const targetWorld = new Float64Array(4 * nt);
  const delta = new Float64Array(3);

  /**
   * Writes the retargeted pose into `targetPose`, every bone included. Allocation-free.
   * @param {PoseLike} sourcePose A pose of the source skeleton.
   * @param {PoseLike} targetPose A pose of the target skeleton.
   * @returns {PoseLike} targetPose
   */
  function apply(sourcePose, targetPose) {
    worldRotations(source.parents, sourcePose.rotations, sourceWorld);
    const tr = targetPose.rotations;
    const tt = targetPose.translations;
    const ts = targetPose.scales;
    for (let t = 0; t < nt; t++) {
      const p = target.parents[t];
      const parent = p < 0 ? IDENTITY : targetWorld;
      const po = p < 0 ? 0 : p * 4;
      const s = sourceOf[t];
      if (s < 0) {
        for (let c = 0; c < 4; c++) tr[t * 4 + c] = target.bindRotations[t * 4 + c];
        for (let c = 0; c < 3; c++) {
          tt[t * 3 + c] = target.bindTranslations[t * 3 + c];
          ts[t * 3 + c] = target.bindScales[t * 3 + c];
        }
        mulAt(targetWorld, t * 4, parent, po, tr, t * 4);
        continue;
      }
      mulAt(targetWorld, t * 4, sourceWorld, s * 4, correction, t * 4);
      normalizeAt(targetWorld, t * 4);
      conjMulAt(tr, t * 4, parent, po, targetWorld, t * 4);
      normalizeAt(tr, t * 4);
      for (let c = 0; c < 3; c++) {
        const bindScale = source.bindScales[s * 3 + c];
        const scale = bindScale === 0 ? 1 : sourcePose.scales[s * 3 + c] / bindScale;
        ts[t * 3 + c] = target.bindScales[t * 3 + c] * scale;
        tt[t * 3 + c] = target.bindTranslations[t * 3 + c];
      }
      if (isRoot[t]) addRootMotion(sourcePose, tt, s, t, parent, po);
    }
    return targetPose;
  }

  /** Adds the source root's translation away from bind, moved into the target's frame. */
  function addRootMotion(sourcePose, tt, s, t, parent, po) {
    for (let c = 0; c < 3; c++) {
      delta[c] = sourcePose.translations[s * 3 + c] - source.bindTranslations[s * 3 + c];
    }
    const sp = source.parents[s];
    if (sp >= 0) rotateAt(delta, 0, sourceWorld, sp * 4, delta, 0, false);
    rotateAt(delta, 0, parent, po, delta, 0, true);
    for (let c = 0; c < 3; c++) tt[t * 3 + c] += delta[c] * ratio[t];
  }

  const mapped = Object.freeze(Object.fromEntries(Object.entries(boneMap)));
  return Object.freeze({ source, target, boneMap: mapped, apply });
}

/** @param {SkeletonLike} skeleton @param {number} i */
function offsetLength(skeleton, i) {
  const t = skeleton.bindTranslations;
  return Math.sqrt(t[i * 3] ** 2 + t[i * 3 + 1] ** 2 + t[i * 3 + 2] ** 2);
}
