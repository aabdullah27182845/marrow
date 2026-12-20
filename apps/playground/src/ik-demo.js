import { resetToBind } from '@marrowjs/core';
import {
  ballConstraint,
  hingeConstraint,
  solveCCD,
  solveFABRIK,
  solveLookAt,
  solveTwoBone,
  twistConstraint,
} from '@marrowjs/ik';

export const SOLVERS = [
  { id: 'two-bone', label: 'Two-bone' },
  { id: 'ccd', label: 'CCD' },
  { id: 'fabrik', label: 'FABRIK' },
  { id: 'look-at', label: 'Look-at' },
];

export const CONSTRAINTS = [
  { id: 'none', label: 'None' },
  { id: 'hinge', label: 'Hinge: one plane, ±60°' },
  { id: 'ball', label: 'Ball 35° + twist ±10°' },
];

/**
 * @typedef {object} IKSettings
 * @property {'two-bone' | 'ccd' | 'fabrik' | 'look-at'} solver
 * @property {'none' | 'hinge' | 'ball'} constraints Used by CCD and FABRIK.
 * @property {number} iterations Used by CCD and FABRIK.
 * @property {number} weight
 * @property {boolean} usePole Used by two-bone.
 * @property {number} maxAngle Radians, used by look-at.
 */

/**
 * Wires every solver to one chain skeleton. Options objects are built once and updated in place,
 * so solving every frame allocates nothing.
 *
 * Two-bone treats the chain as a limb from the first joint to the last, bending at the middle
 * one; the bones in between are carried along. Look-at aims the whole chain from its root.
 * @param {ReturnType<typeof import('@marrowjs/core').createSkeleton>} skeleton A single chain.
 * @param {ReturnType<typeof import('@marrowjs/core').createPose>} pose
 */
export function createIKDemo(skeleton, pose) {
  const last = skeleton.boneCount - 1;
  const chain = Array.from({ length: skeleton.boneCount }, (_, i) => i);
  const target = new Float64Array(3);
  const pole = new Float64Array(3);
  const inner = (make) => chain.map((_, i) => (i < last ? make() : null));
  const constraintSets = {
    none: null,
    hinge: inner(() => hingeConstraint({ axis: [1, 0, 0], min: -Math.PI / 3, max: Math.PI / 3 })),
    ball: inner(() => [
      ballConstraint({ maxAngle: (35 * Math.PI) / 180 }),
      twistConstraint({ min: -Math.PI / 18, max: Math.PI / 18 }),
    ]),
  };
  const chainOptions = { chain, target, iterations: 10, constraints: null, weight: 1 };
  const twoBone = { root: 0, mid: Math.floor(last / 2), tip: last, target, pole: null, weight: 1 };
  const lookAt = { bone: 0, target, forward: [0, 1, 0], up: [0, 0, 1], maxAngle: 0, weight: 1 };

  /**
   * Resets the pose to bind, then solves toward `target` with the chosen settings.
   * @param {IKSettings} settings
   * @returns {boolean} Whether the target was reached.
   */
  function solve(settings) {
    resetToBind(skeleton, pose);
    switch (settings.solver) {
      case 'two-bone':
        twoBone.pole = settings.usePole ? pole : null;
        twoBone.weight = settings.weight;
        return solveTwoBone(skeleton, pose, twoBone);
      case 'look-at':
        lookAt.maxAngle = settings.maxAngle;
        lookAt.weight = settings.weight;
        return solveLookAt(skeleton, pose, lookAt);
      default:
        chainOptions.iterations = settings.iterations;
        chainOptions.constraints = constraintSets[settings.constraints];
        chainOptions.weight = settings.weight;
        return (settings.solver === 'ccd' ? solveCCD : solveFABRIK)(skeleton, pose, chainOptions);
    }
  }

  return { target, pole, solve };
}
