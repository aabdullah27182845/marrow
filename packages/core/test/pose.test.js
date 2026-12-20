import { describe, expect, it } from 'vitest';
import { copyPose, createPose, createSkeleton, resetToBind } from '@marrowjs/core';

const skeleton = createSkeleton({
  names: ['root', 'child'],
  parents: [-1, 0],
  bindTranslations: [0, 0, 0, 0, 1, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
  bindScales: [1, 1, 1, 2, 2, 2],
});

describe('poses', () => {
  it('createPose copies the bind pose into independent typed arrays', () => {
    const pose = createPose(skeleton);
    expect(pose.translations).toBeInstanceOf(Float32Array);
    expect(Array.from(pose.translations)).toEqual([0, 0, 0, 0, 1, 0]);
    expect(Array.from(pose.rotations)).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
    expect(Array.from(pose.scales)).toEqual([1, 1, 1, 2, 2, 2]);
    pose.translations[4] = 5;
    expect(skeleton.bindTranslations[4]).toBe(1);
  });

  it('copyPose copies every channel and returns dst', () => {
    const src = createPose(skeleton);
    src.translations[0] = 3;
    src.rotations[2] = 1;
    src.rotations[3] = 0;
    src.scales[5] = 4;
    const dst = createPose(skeleton);
    expect(copyPose(src, dst)).toBe(dst);
    expect(Array.from(dst.translations)).toEqual(Array.from(src.translations));
    expect(Array.from(dst.rotations)).toEqual(Array.from(src.rotations));
    expect(Array.from(dst.scales)).toEqual(Array.from(src.scales));
    expect(dst.translations).not.toBe(src.translations);
  });

  it('resetToBind restores the bind pose in place', () => {
    const pose = createPose(skeleton);
    const { translations } = pose;
    pose.translations.fill(9);
    pose.rotations.fill(9);
    pose.scales.fill(9);
    expect(resetToBind(skeleton, pose)).toBe(pose);
    expect(pose.translations).toBe(translations);
    expect(Array.from(pose.translations)).toEqual([0, 0, 0, 0, 1, 0]);
    expect(Array.from(pose.rotations)).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
    expect(Array.from(pose.scales)).toEqual([1, 1, 1, 2, 2, 2]);
  });
});
