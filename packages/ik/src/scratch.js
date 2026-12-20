// @ts-check

/** @typedef {ReturnType<typeof import('@marrowjs/core').createSkeleton>} Skeleton */
/** @typedef {ReturnType<typeof import('@marrowjs/core').createPose>} Pose */
/** @typedef {import('./constraints.js').ConstraintEntry} ConstraintEntry */

/**
 * Working memory for the solvers, sized for one skeleton. Chain buffers are indexed by position
 * in the chain, not by bone index.
 * @typedef {{
 *   readonly boneCount: number,
 *   readonly world: Float32Array,
 *   readonly worldRotations: Float64Array,
 *   readonly chain: Int32Array,
 *   readonly positions: Float64Array,
 *   readonly goals: Float64Array,
 *   readonly lengths: Float64Array,
 *   readonly deltas: Float64Array,
 *   readonly rest: Float64Array,
 *   readonly parentRest: Float64Array,
 *   length: number,
 *   skeleton: Skeleton | null,
 *   pose: Pose | null,
 *   constraints: readonly ConstraintEntry[] | null,
 * }} IKScratch
 */

/**
 * Preallocates everything a solver needs for `skeleton`, so solving allocates nothing. Solvers
 * fall back to a scratch cached per skeleton when none is passed, so this is only needed to keep
 * separate solvers from sharing memory, for example across workers.
 * @param {Skeleton} skeleton
 * @returns {IKScratch}
 */
export function createIKScratch(skeleton) {
  const n = skeleton.boneCount;
  return {
    boneCount: n,
    world: new Float32Array(16 * n),
    worldRotations: new Float64Array(4 * n),
    chain: new Int32Array(n),
    positions: new Float64Array(3 * n),
    goals: new Float64Array(3 * n),
    lengths: new Float64Array(n),
    deltas: new Float64Array(4 * n),
    rest: new Float64Array(4 * n),
    parentRest: new Float64Array(4 * n),
    length: 0,
    skeleton: null,
    pose: null,
    constraints: null,
  };
}

/** @type {WeakMap<Skeleton, IKScratch>} */
const cache = new WeakMap();

/**
 * The scratch shared by solver calls that do not pass one.
 * @param {Skeleton} skeleton
 * @returns {IKScratch}
 */
export function scratchFor(skeleton) {
  let scratch = cache.get(skeleton);
  if (scratch === undefined) {
    scratch = createIKScratch(skeleton);
    cache.set(skeleton, scratch);
  }
  return scratch;
}
