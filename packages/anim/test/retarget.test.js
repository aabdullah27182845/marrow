import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton, quat } from '@marrowjs/core';
import { createRetargeter } from '@marrowjs/anim';
import { expectClose, seededRandom } from './helpers.js';
import { humanoid, jointPositions, randomPose, randomQuat, sameOrder } from './humanoid.js';

const direction = (from, to) => {
  const d = to.map((c, k) => c - from[k]);
  const len = Math.hypot(...d);
  return d.map((c) => c / len);
};
describe('createRetargeter', () => {
  const rand = seededRandom(17);

  it('returns the same pose on an identical skeleton', () => {
    const skeleton = humanoid();
    const retarget = createRetargeter(skeleton, skeleton, sameOrder(skeleton));
    for (let n = 0; n < 50; n++) {
      const pose = randomPose(rand, skeleton);
      const out = retarget.apply(pose, createPose(skeleton));
      expectClose(out.translations, pose.translations, 1e-6);
      expectClose(out.scales, pose.scales, 1e-6);
      expectClose(out.rotations, pose.rotations, 1e-5);
    }
  });

  it('scales root translation by 2 and keeps rotations on a skeleton twice the size', () => {
    const small = humanoid();
    const big = humanoid({ length: () => 2 });
    const retarget = createRetargeter(small, big, sameOrder(small, big));
    for (let n = 0; n < 50; n++) {
      const pose = randomPose(rand, small);
      const out = retarget.apply(pose, createPose(big));
      const doubled = Array.from(pose.translations.subarray(0, 3), (c) => c * 2);
      expectClose(out.translations.subarray(0, 3), doubled, 1e-5);
      expectClose(out.translations.subarray(3), big.bindTranslations.subarray(3), 1e-6);
      expectClose(out.rotations, pose.rotations, 1e-5);
    }
  });

  it('matches world-space limb directions across different rest rotations and proportions', () => {
    const source = humanoid({ restRotation: () => randomQuat(rand, 2) });
    const target = humanoid({
      length: () => 0.7 + rand(),
      restRotation: () => randomQuat(rand, 2),
      rename: (n) => `mixamorig:${n}`,
    });
    const retarget = createRetargeter(source, target, sameOrder(source, target));
    for (let n = 0; n < 50; n++) {
      const pose = randomPose(rand, source);
      const out = retarget.apply(pose, createPose(target));
      const a = jointPositions(source, pose);
      const b = jointPositions(target, out);
      source.parents.forEach((p, i) => {
        if (p >= 0) expectClose(direction(b[p], b[i]), direction(a[p], a[i]), 1e-4);
      });
      for (let i = 0; i < target.boneCount; i++) {
        expect(Math.hypot(...out.rotations.subarray(i * 4, i * 4 + 4))).toBeCloseTo(1, 5);
      }
    }
  });

  it('moves the root through a rotated parent frame', () => {
    const source = humanoid();
    // The target's root sits under an unmapped armature bone turned 90 degrees about Z.
    const turn = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
    const unturn = [0, 0, -Math.SQRT1_2, Math.SQRT1_2];
    const target = createSkeleton({
      names: ['Armature', ...source.names],
      parents: [-1, ...Array.from(source.parents, (p) => (p < 0 ? 0 : p + 1))],
      bindTranslations: [
        0,
        0,
        0,
        ...quat.rotateVec3([0, 0, 0], unturn, [0, 1, 0]),
        ...source.bindTranslations.subarray(3),
      ],
      bindRotations: [...turn, ...unturn, ...source.bindRotations.subarray(4)],
    });
    const map = sameOrder(source, { names: target.names.slice(1) });
    const retarget = createRetargeter(source, target, map);
    const pose = createPose(source);
    pose.translations.set([0.5, 1.2, -0.3], 0);
    const out = retarget.apply(pose, createPose(target));
    expectClose(jointPositions(target, out)[1], [0.5, 1.2, -0.3], 1e-5);
    expectClose(out.rotations.subarray(0, 4), turn, 1e-6);
  });

  it('writes unmapped target bones in their bind pose and transfers scale ratios', () => {
    const source = humanoid();
    const target = humanoid({ length: () => 1.5 });
    const retarget = createRetargeter(source, target, { hips: 'hips', spine: 'spine' });
    const pose = randomPose(rand, source);
    pose.scales.set([2, 2, 2], 3);
    const out = createPose(target);
    out.rotations.fill(0);
    retarget.apply(pose, out);
    expectClose(out.rotations.subarray(8), target.bindRotations.subarray(8));
    expectClose(out.scales.subarray(3, 6), [2, 2, 2]);
    expect(retarget.boneMap).toEqual({ hips: 'hips', spine: 'spine' });
    expect(Object.isFrozen(retarget.boneMap)).toBe(true);
  });

  it('falls back to the overall size ratio for a root at the origin', () => {
    const atOrigin = (s) =>
      createSkeleton({
        names: s.names,
        parents: s.parents,
        bindTranslations: [0, 0, 0, ...s.bindTranslations.subarray(3)],
        bindRotations: s.bindRotations,
      });
    const source = atOrigin(humanoid());
    const target = atOrigin(humanoid({ length: () => 3 }));
    const retarget = createRetargeter(source, target, sameOrder(source, target));
    const pose = createPose(source);
    pose.translations.set([1, 0, 0], 0);
    const out = retarget.apply(pose, createPose(target));
    expectClose(out.translations.subarray(0, 3), [3, 0, 0], 1e-5);
  });

  it('rejects bad bone maps', () => {
    const s = humanoid();
    expect(() => createRetargeter(s, s, null)).toThrow(/boneMap must be an object/);
    expect(() => createRetargeter(s, s, { tail: 'hips' })).toThrow(/unknown source bone "tail"/);
    expect(() => createRetargeter(s, s, { hips: 'tail' })).toThrow(/unknown target bone "tail"/);
    expect(() => createRetargeter(s, s, { hips: 'hips', spine: 'hips' })).toThrow(/more than one/);
  });
});
