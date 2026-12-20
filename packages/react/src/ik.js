// @ts-check
import { useCallback, useContext, useEffect, useRef } from 'react';
import { solveCCD, solveFABRIK, solveLookAt, solveTwoBone } from '@marrowjs/ik';
import { RigContext } from './rig.js';

const SOLVERS = {
  twoBone: solveTwoBone,
  ccd: solveCCD,
  fabrik: solveFABRIK,
  lookAt: solveLookAt,
};
const BONE_FIELDS = ['root', 'mid', 'tip', 'bone'];

/**
 * @typedef {object} IKHookOptions
 * @property {keyof typeof SOLVERS} solver Which `@marrowjs/ik` solver to run.
 * @property {import('@marrowjs/core').Skeleton} [skeleton] Defaults to the `RigProvider`'s.
 * Every other field goes to the solver as is, except that `root`, `mid`, `tip`, `bone` and the
 * entries of `chain` may be bone names instead of indices.
 */

/**
 * Runs an IK solver from a frame loop without re-rendering. `targetRef.current` is the world-space
 * target, a `Float64Array` `[x, y, z]` to write into (or replace with any `[x, y, z]`). `solve`
 * is stable across renders, always uses the latest options, and returns whether the target was
 * reached. Options are resolved once per options object, so solving is allocation-free.
 * @param {IKHookOptions & Record<string, unknown>} options
 */
export function useIK(options) {
  const rig = useContext(RigContext);
  const targetRef = useRef(/** @type {ArrayLike<number>} */ (new Float64Array(3)));
  const latest = useRef({ options, rig });
  const resolved = useRef(/** @type {{ from: unknown, rig: unknown, args: any } | null} */ (null));

  useEffect(() => {
    latest.current = { options, rig };
  });

  const solve = useCallback(
    /**
     * @param {import('@marrowjs/core').Pose} [pose] Defaults to the `RigProvider`'s pose.
     * @returns {boolean}
     */
    (pose) => {
      const { options, rig } = latest.current;
      let entry = resolved.current;
      if (!entry || entry.from !== options || entry.rig !== rig) {
        entry = { from: options, rig, args: resolveOptions(options, rig) };
        resolved.current = entry;
      }
      const { solve: solver, skeleton, solverOptions } = entry.args;
      const target = pose ?? rig?.pose;
      if (!target) throw new Error('useIK: solve needs a pose or a RigProvider');
      solverOptions.target = targetRef.current;
      return solver(skeleton, target, solverOptions);
    },
    [],
  );

  return { targetRef, solve };
}

/**
 * @param {IKHookOptions & Record<string, unknown>} options
 * @param {import('./rig.js').Rig | null} rig
 */
function resolveOptions(options, rig) {
  const { solver, skeleton = rig?.skeleton, ...rest } = options;
  const solve = SOLVERS[solver];
  if (!solve) {
    throw new Error(`useIK: unknown solver "${solver}"; use ${Object.keys(SOLVERS).join(', ')}`);
  }
  if (!skeleton) throw new Error('useIK: pass a skeleton or use a RigProvider');
  const index = (/** @type {unknown} */ bone) => {
    if (typeof bone !== 'string') return bone;
    const i = skeleton.indexOf(bone);
    if (i < 0) throw new Error(`useIK: unknown bone "${bone}"`);
    return i;
  };
  /** @type {Record<string, any>} */
  const solverOptions = { ...rest };
  for (const field of BONE_FIELDS)
    if (field in solverOptions) solverOptions[field] = index(solverOptions[field]);
  if (Array.isArray(solverOptions.chain)) solverOptions.chain = solverOptions.chain.map(index);
  return { solve, skeleton, solverOptions };
}
