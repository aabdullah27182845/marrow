import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton, quat } from '@marrowjs/core';
import { addPoses, applyMask, blendPoses, createMask, subtractPoses } from '@marrowjs/anim';
import { expectClose, seededRandom } from './helpers.js';

const BONES = 6;
const skeleton = createSkeleton({
  names: ['root', 'spine', 'head', 'armL', 'handL', 'leg'],
  parents: [-1, 0, 1, 1, 3, 0],
  bindTranslations: new Array(BONES * 3).fill(0),
  bindRotations: Array.from({ length: BONES }, () => [0, 0, 0, 1]).flat(),
});

function randomPose(rand) {
  const pose = createPose(skeleton);
  for (let i = 0; i < BONES * 3; i++) {
    pose.translations[i] = rand() * 4 - 2;
    pose.scales[i] = 0.5 + rand();
  }
  for (let i = 0; i < BONES; i++) {
    const q = [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5];
    quat.normalize(q, q);
    pose.rotations.set(q, i * 4);
  }
  return pose;
}

const bone = (pose, i) => pose.rotations.subarray(i * 4, i * 4 + 4);
const angleBetween = (a, b) => {
  const dot = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return 2 * Math.acos(Math.min(1, dot));
};

describe('blendPoses', () => {
  const rand = seededRandom(3);

  it('equals the inputs exactly at t = 0 and t = 1', () => {
    for (let n = 0; n < 50; n++) {
      const a = randomPose(rand);
      const b = randomPose(rand);
      const out = createPose(skeleton);
      for (const [t, expected] of [
        [0, a],
        [1, b],
        [-0.5, a],
        [1.5, b],
      ]) {
        blendPoses(a, b, t, out);
        expect(out.translations).toEqual(expected.translations);
        expect(out.rotations).toEqual(expected.rotations);
        expect(out.scales).toEqual(expected.scales);
      }
    }
  });

  it('lerps translations and scales and slerps rotations', () => {
    const a = randomPose(rand);
    const b = randomPose(rand);
    const out = createPose(skeleton);
    blendPoses(a, b, 0.3, out);
    for (let i = 0; i < BONES * 3; i++) {
      expect(out.translations[i]).toBeCloseTo(a.translations[i] * 0.7 + b.translations[i] * 0.3, 5);
      expect(out.scales[i]).toBeCloseTo(a.scales[i] * 0.7 + b.scales[i] * 0.3, 5);
    }
    for (let i = 0; i < BONES; i++) {
      expectClose(bone(out, i), quat.slerp([0, 0, 0, 0], bone(a, i), bone(b, i), 0.3), 1e-5);
    }
  });

  it('slerps along the shortest path', () => {
    for (let n = 0; n < 50; n++) {
      const a = randomPose(rand);
      const b = randomPose(rand);
      // Negating a quaternion gives the same rotation from the other hemisphere.
      const flipped = createPose(skeleton);
      for (let i = 0; i < BONES * 4; i++) flipped.rotations[i] = -b.rotations[i];
      const out = createPose(skeleton);
      blendPoses(a, flipped, 0.5, out);
      for (let i = 0; i < BONES; i++) {
        const full = angleBetween(bone(a, i), bone(b, i));
        expect(full).toBeLessThanOrEqual(Math.PI + 1e-6);
        expect(angleBetween(bone(a, i), bone(out, i))).toBeCloseTo(full / 2, 4);
        expect(angleBetween(bone(out, i), bone(b, i))).toBeCloseTo(full / 2, 4);
        expect(Math.hypot(...bone(out, i))).toBeCloseTo(1, 6);
      }
    }
  });

  it('allows out to alias either input', () => {
    const a = randomPose(rand);
    const b = randomPose(rand);
    const expected = blendPoses(a, b, 0.6, createPose(skeleton));
    const a2 = createPose(skeleton);
    a2.translations.set(a.translations);
    a2.rotations.set(a.rotations);
    a2.scales.set(a.scales);
    expect(blendPoses(a2, b, 0.6, a2)).toBe(a2);
    expect(a2).toEqual(expected);
    expect(blendPoses(a, b, 0.6, b)).toEqual(expected);
  });
});

describe('addPoses and subtractPoses', () => {
  const rand = seededRandom(5);

  it('round-trip: adding the difference to the reference gives the pose back', () => {
    for (let n = 0; n < 50; n++) {
      const pose = randomPose(rand);
      const reference = randomPose(rand);
      const additive = subtractPoses(pose, reference, createPose(skeleton));
      const out = addPoses(reference, additive, 1, createPose(skeleton));
      expectClose(out.translations, pose.translations, 1e-5);
      expectClose(out.scales, pose.scales, 1e-5);
      for (let i = 0; i < BONES; i++) {
        expect(angleBetween(bone(out, i), bone(pose, i))).toBeLessThan(1e-3);
      }
    }
  });

  it('copies the base at weight 0 and scales the difference in between', () => {
    const base = randomPose(rand);
    const additive = createPose(skeleton);
    additive.translations.fill(2);
    additive.scales.fill(3);
    const axisAngle = [Math.sin(0.5), 0, 0, Math.cos(0.5)]; // 1 rad about X
    for (let i = 0; i < BONES; i++) additive.rotations.set(axisAngle, i * 4);

    const zero = addPoses(base, additive, 0, createPose(skeleton));
    expectClose(zero.translations, base.translations);
    expectClose(zero.scales, base.scales);
    expectClose(zero.rotations, base.rotations);

    const half = addPoses(base, additive, 0.5, createPose(skeleton));
    for (let i = 0; i < BONES * 3; i++) {
      expect(half.translations[i]).toBeCloseTo(base.translations[i] + 1, 5);
      expect(half.scales[i]).toBeCloseTo(base.scales[i] * 2, 5);
    }
    for (let i = 0; i < BONES; i++) {
      expect(angleBetween(bone(half, i), bone(base, i))).toBeCloseTo(0.5, 5);
    }
  });

  it('allows out to alias the base, and treats a zero reference scale as a ratio of 1', () => {
    const pose = randomPose(rand);
    const reference = randomPose(rand);
    reference.scales[4] = 0;
    const additive = subtractPoses(pose, reference, createPose(skeleton));
    expect(additive.scales[4]).toBe(1);
    const expected = addPoses(reference, additive, 0.7, createPose(skeleton));
    expect(addPoses(reference, additive, 0.7, reference)).toEqual(expected);
  });
});

describe('applyMask and createMask', () => {
  const rand = seededRandom(9);

  it('keeps bones at weight 1, replaces them with the base at 0 and blends between', () => {
    const pose = randomPose(rand);
    const base = randomPose(rand);
    const original = blendPoses(pose, pose, 0, createPose(skeleton));
    const mask = new Float32Array([1, 0, 0.5, 1, 0, 1]);
    expect(applyMask(pose, base, mask)).toBe(pose);
    for (const i of [0, 3, 5]) expect(bone(pose, i)).toEqual(bone(original, i));
    for (const i of [1, 4]) expect(bone(pose, i)).toEqual(bone(base, i));
    const half = blendPoses(base, original, 0.5, createPose(skeleton));
    expect(bone(pose, 2)).toEqual(bone(half, 2));
    expect(pose.translations.subarray(6, 9)).toEqual(half.translations.subarray(6, 9));
  });

  it('builds masks from bone names, spreading to descendants by default', () => {
    expect(Array.from(createMask(skeleton, ['spine']))).toEqual([0, 1, 1, 1, 1, 0]);
    expect(Array.from(createMask(skeleton, ['armL', 5]))).toEqual([0, 0, 0, 1, 1, 1]);
    expect(Array.from(createMask(skeleton, ['spine'], { descendants: false }))).toEqual([
      0, 1, 0, 0, 0, 0,
    ]);
    expect(Array.from(createMask(skeleton, ['armL'], { weight: 0.5 }))).toEqual([
      0, 0, 0, 0.5, 0.5, 0,
    ]);
  });

  it('rejects unknown bones', () => {
    expect(() => createMask(skeleton, ['tail'])).toThrow(/unknown bone "tail"/);
    expect(() => createMask(skeleton, [6])).toThrow(/unknown bone 6/);
  });
});
