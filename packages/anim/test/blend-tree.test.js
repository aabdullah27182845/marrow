import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import { createBlendTree1D, createClip } from '@marrowjs/anim';

const skeleton = createSkeleton({
  names: ['a', 'b'],
  parents: [-1, 0],
  bindTranslations: [0, 0, 0, 0, 1, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
});

/** A clip that holds bone `a` at x = `x`. */
const holdAt = (x, duration = 1) =>
  createClip({
    tracks: [{ bone: 'a', path: 'translation', times: [0, duration], values: [x, 0, 0, x, 0, 0] }],
  });

/** A clip that moves bone `a` from x = 0 to x = `duration` and back to 0 over two durations. */
const ramp = (duration) =>
  createClip({
    tracks: [
      {
        bone: 'a',
        path: 'translation',
        times: [0, duration, 2 * duration],
        values: [0, 0, 0, duration, 0, 0, 0, 0, 0],
      },
    ],
  });

const xAt = (tree, param, time) =>
  tree.evaluate(param, time, skeleton, createPose(skeleton)).translations[0];

describe('createBlendTree1D', () => {
  const tree = createBlendTree1D({
    clips: [holdAt(0), holdAt(1), holdAt(3)],
    thresholds: [0, 1, 2],
  });

  it('blends the two clips around the parameter', () => {
    expect(xAt(tree, 0.5, 0.2)).toBeCloseTo(0.5, 6);
    expect(xAt(tree, 1.5, 0.2)).toBeCloseTo(2, 6);
    expect(xAt(tree, 1.75, 0.2)).toBeCloseTo(2.5, 6);
  });

  it('plays one clip exactly at a threshold and at either end', () => {
    expect(xAt(tree, 0, 0.2)).toBe(0);
    expect(xAt(tree, 1, 0.2)).toBe(1);
    expect(xAt(tree, -4, 0.2)).toBe(0);
    expect(xAt(tree, 9, 0.2)).toBe(3);
    expect(xAt(tree, NaN, 0.2)).toBe(0);
  });

  it('leaves channels the clips do not animate as they were', () => {
    for (const param of [0, 0.5]) {
      const out = createPose(skeleton);
      out.translations[4] = 7;
      out.rotations.set([0, 1, 0, 0], 4);
      tree.evaluate(param, 0.2, skeleton, out);
      expect(out.translations[4]).toBe(7);
      expect(Array.from(out.rotations.subarray(4))).toEqual([0, 1, 0, 0]);
    }
  });

  it('samples every clip at the same time without sync', () => {
    const unsynced = createBlendTree1D({ clips: [ramp(1), ramp(2)], thresholds: [0, 1] });
    expect(unsynced.sync).toBe(false);
    expect(xAt(unsynced, 0.5, 0.5)).toBeCloseTo(0.5, 6);
    expect(xAt(unsynced, 0, 2.5)).toBeCloseTo(0.5, 6); // ramp(1) loops every 2 s
  });

  it('samples every clip at the same phase with sync', () => {
    const synced = createBlendTree1D({
      clips: [ramp(0.5), ramp(1)],
      thresholds: [0, 1],
      sync: true,
    });
    // Phase 0.25 is a quarter of the way through each clip, where x is 0.25 and 0.5.
    expect(xAt(synced, 0, 0.25)).toBeCloseTo(0.25, 6);
    expect(xAt(synced, 1, 0.25)).toBeCloseTo(0.5, 6);
    expect(xAt(synced, 0.5, 0.25)).toBeCloseTo(0.375, 6);
    expect(xAt(synced, 0.5, 3.25)).toBeCloseTo(0.375, 6);
    expect(xAt(synced, 0.5, -0.75)).toBeCloseTo(0.375, 6);
  });

  it('reports the blended cycle length', () => {
    const synced = createBlendTree1D({
      clips: [ramp(0.5), ramp(1)],
      thresholds: [2, 4],
      sync: true,
    });
    expect(synced.duration(0)).toBe(1);
    expect(synced.duration(3)).toBeCloseTo(1.5, 9);
    expect(synced.duration(8)).toBe(2);
  });

  it('copies its inputs', () => {
    const clips = [holdAt(0)];
    const thresholds = [0];
    const single = createBlendTree1D({ clips, thresholds });
    clips.push(holdAt(1));
    thresholds.push(1);
    expect(single.clips).toHaveLength(1);
    expect(single.thresholds).toEqual([0]);
    expect(Object.isFrozen(single)).toBe(true);
  });

  it('rejects bad definitions', () => {
    const clip = holdAt(0);
    expect(() => createBlendTree1D({ clips: [], thresholds: [] })).toThrow(/non-empty/);
    expect(() => createBlendTree1D({ clips: [{}], thresholds: [0] })).toThrow(/clips\[0\]/);
    expect(() => createBlendTree1D({ clips: [clip], thresholds: [0, 1] })).toThrow(/one number/);
    expect(() => createBlendTree1D({ clips: [clip, clip], thresholds: [1, 1] })).toThrow(
      /strictly increasing/,
    );
    expect(() => createBlendTree1D({ clips: [clip], thresholds: [Infinity] })).toThrow(/finite/);
    expect(() => createBlendTree1D({ clips: [clip], thresholds: [0], sync: 1 })).toThrow(/sync/);
  });
});
