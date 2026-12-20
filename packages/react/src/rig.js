// @ts-check
import { createContext, createElement, useContext, useMemo } from 'react';
import { createPose, createSkeleton } from '@marrowjs/core';

/** @typedef {import('@marrowjs/core').Skeleton} Skeleton */
/** @typedef {import('@marrowjs/core').SkeletonData} SkeletonData */
/** @typedef {{ skeleton: Skeleton, pose: import('@marrowjs/core').Pose }} Rig */

/** @type {import('react').Context<Rig | null>} */
export const RigContext = createContext(/** @type {Rig | null} */ (null));

/** @param {unknown} value */
function isSkeleton(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    'inverseBind' in value &&
    'indexOf' in value &&
    typeof value.indexOf === 'function'
  );
}

/**
 * A skeleton for `source`, created once per source object. Pass a skeleton to use it as is, or
 * skeleton data to build one with `createSkeleton`. Keep `source` stable (a module constant,
 * state, or `useMemo`), since a new object builds a new skeleton.
 * @template {Skeleton | SkeletonData | null | undefined} T
 * @param {T} source
 * @returns {T extends null | undefined ? null : Skeleton}
 */
export function useSkeleton(source) {
  return /** @type {any} */ (
    useMemo(() => {
      if (source === null || source === undefined) return null;
      return isSkeleton(source) ? source : createSkeleton(/** @type {SkeletonData} */ (source));
    }, [source])
  );
}

/**
 * Shares a skeleton and one pose of it with the components below, which read them with
 * `useRig`. The pose is created once per skeleton; frame loops write into it in place.
 * @param {{ skeleton: Skeleton | SkeletonData, children?: import('react').ReactNode }} props
 */
export function RigProvider({ skeleton, children }) {
  const resolved = useSkeleton(skeleton);
  const value = useMemo(() => ({ skeleton: resolved, pose: createPose(resolved) }), [resolved]);
  return createElement(RigContext.Provider, { value }, children);
}

/**
 * The skeleton and pose from the nearest `RigProvider`.
 * @returns {Rig}
 */
export function useRig() {
  const rig = useContext(RigContext);
  if (!rig) throw new Error('useRig: no RigProvider above this component');
  return rig;
}
