import { describe, expect, it } from 'vitest';
import { createPose, createSkeleton } from '@marrowjs/core';
import { createClip, sampleClip } from '@marrowjs/anim';
import { expectClose, seededRandom } from './helpers.js';

const S = Math.SQRT1_2;
const skeleton = createSkeleton({
  names: ['hip', 'knee'],
  parents: [-1, 0],
  bindTranslations: [0, 1, 0, 0, -0.5, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
});
const NO_LOOP = { loop: false };

/** Samples a single-track clip on bone 0 and returns that bone's channel. */
function sampleOne(trackInput, time, options = NO_LOOP) {
  const clip = createClip({ tracks: [{ bone: 0, ...trackInput }] });
  const pose = createPose(skeleton);
  sampleClip(clip, skeleton, time, pose, options);
  const key = { translation: 'translations', rotation: 'rotations', scale: 'scales' }[
    trackInput.path
  ];
  const stride = trackInput.path === 'rotation' ? 4 : 3;
  return Array.from(pose[key].subarray(0, stride));
}

function randomTrack(path, interpolation, rand) {
  const stride = path === 'rotation' ? 4 : 3;
  const times = [0, 0.1, 0.35, 0.8, 1.7];
  const perKey = interpolation === 'cubic' ? 3 : 1;
  const values = [];
  for (let k = 0; k < times.length * perKey; k++) {
    const v = Array.from({ length: stride }, () => rand() * 2 - 1);
    if (stride === 4 && (perKey === 1 || k % 3 === 1)) {
      const len = Math.hypot(...v);
      for (let c = 0; c < 4; c++) v[c] /= len;
    }
    values.push(...v);
  }
  return { path, interpolation, times, values };
}

describe('sampleClip at keyframe times', () => {
  const rand = seededRandom(42);
  for (const interpolation of ['step', 'linear', 'cubic']) {
    for (const path of ['translation', 'rotation', 'scale']) {
      it(`returns ${interpolation} ${path} keyframe values exactly`, () => {
        const input = randomTrack(path, interpolation, rand);
        const clip = createClip({ tracks: [{ bone: 1, ...input }] });
        const { times, values, stride } = clip.tracks[0];
        const key = { translation: 'translations', rotation: 'rotations', scale: 'scales' }[path];
        const pose = createPose(skeleton);
        for (let k = 0; k < times.length; k++) {
          const from = (interpolation === 'cubic' ? k * 3 + 1 : k) * stride;
          const expected = Array.from(values.subarray(from, from + stride));
          sampleClip(clip, skeleton, input.times[k], pose, NO_LOOP);
          expect(Array.from(pose[key].subarray(stride, stride * 2))).toEqual(expected);
          if (k < times.length - 1) {
            sampleClip(clip, skeleton, input.times[k], pose);
            expect(Array.from(pose[key].subarray(stride, stride * 2))).toEqual(expected);
          }
        }
      });
    }
  }
});

describe('sampleClip interpolation', () => {
  it('lerps translation and scale', () => {
    const track = { times: [0, 2], values: [0, 0, 0, 2, 4, -6] };
    expectClose(sampleOne({ ...track, path: 'translation' }, 0.5), [0.5, 1, -1.5]);
    expectClose(sampleOne({ ...track, path: 'scale' }, 1), [1, 2, -3]);
  });

  it('slerps rotation along the shortest path', () => {
    const half = Math.PI / 8;
    const expected = [0, 0, Math.sin(half), Math.cos(half)];
    const values = [0, 0, 0, 1, 0, 0, S, S];
    expectClose(sampleOne({ path: 'rotation', times: [0, 1], values }, 0.5), expected);
    const flipped = [0, 0, 0, 1, 0, 0, -S, -S];
    expectClose(sampleOne({ path: 'rotation', times: [0, 1], values: flipped }, 0.5), expected);
  });

  it('nlerps nearly identical rotations', () => {
    const e = 1e-4;
    const values = [0, 0, 0, 1, 0, Math.sin(e / 2), 0, Math.cos(e / 2)];
    const q = sampleOne({ path: 'rotation', times: [0, 1], values }, 0.5);
    expectClose(q, [0, Math.sin(e / 4), 0, Math.cos(e / 4)], 1e-7);
  });

  it('step holds each keyframe until the next one', () => {
    const track = { path: 'translation', interpolation: 'step', times: [0, 1, 2] };
    const values = [0, 0, 0, 5, 5, 5, 9, 9, 9];
    expect(sampleOne({ ...track, values }, 0.99)).toEqual([0, 0, 0]);
    expect(sampleOne({ ...track, values }, 1.5)).toEqual([5, 5, 5]);
  });

  it('cubic follows the glTF Hermite basis (hand-computed at u = 0.5)', () => {
    const track = { path: 'translation', interpolation: 'cubic', times: [0, 1] };
    // Per keyframe: in-tangent, value, out-tangent.
    const flat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0];
    expectClose(sampleOne({ ...track, values: flat }, 0.5), [0.5, 0.5, 0.5]);
    const out = flat.slice();
    out.splice(6, 3, 2, 2, 2); // out-tangent of keyframe 0
    expectClose(sampleOne({ ...track, values: out }, 0.5), [0.75, 0.75, 0.75]);
    const inT = flat.slice();
    inT.splice(9, 3, 2, 2, 2); // in-tangent of keyframe 1
    expectClose(sampleOne({ ...track, values: inT }, 0.5), [0.25, 0.25, 0.25]);
  });

  it('cubic reproduces a cubic polynomial on uneven keyframes', () => {
    const f = (t) => t * t * t - t;
    const df = (t) => 3 * t * t - 1;
    const times = [0, 0.5, 1.5, 2];
    const values = times.flatMap((t) => [df(t), 0, 0, f(t), 0, 0, df(t), 0, 0]);
    const rand = seededRandom(3);
    for (let i = 0; i < 20; i++) {
      const t = rand() * 2;
      const [x] = sampleOne({ path: 'translation', interpolation: 'cubic', times, values }, t);
      expect(x).toBeCloseTo(f(t), 5);
    }
  });

  it('cubic rotations come out normalised', () => {
    const values = [0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, S, S, 0, 0, 0, 0];
    const q = sampleOne({ path: 'rotation', interpolation: 'cubic', times: [0, 1], values }, 0.3);
    expect(Math.hypot(...q)).toBeCloseTo(1, 6);
  });
});

describe('sampleClip timing', () => {
  const track = { path: 'translation', times: [0, 2], values: [0, 0, 0, 2, 0, 0] };

  it('clamps outside the keyframe range when not looping', () => {
    expect(sampleOne(track, -1)).toEqual([0, 0, 0]);
    expect(sampleOne(track, 5)).toEqual([2, 0, 0]);
  });

  it('wraps time into [0, duration) when looping, which is the default', () => {
    expectClose(sampleOne(track, 2.5, {}), [0.5, 0, 0]);
    expectClose(sampleOne(track, -0.5, { loop: true }), [1.5, 0, 0]);
    expect(sampleOne(track, 2, {})).toEqual([0, 0, 0]);
  });

  it('handles a single-keyframe clip of zero duration', () => {
    expect(sampleOne({ path: 'scale', times: [0], values: [2, 2, 2] }, 3, {})).toEqual([2, 2, 2]);
  });
});

describe('sampleClip bones', () => {
  it('resolves bone names, skips missing bones and leaves other channels alone', () => {
    const clip = createClip({
      tracks: [
        { bone: 'knee', path: 'translation', times: [0], values: [7, 8, 9] },
        { bone: 'ankle', path: 'translation', times: [0], values: [1, 1, 1] },
        { bone: 9, path: 'scale', times: [0], values: [3, 3, 3] },
      ],
    });
    const pose = createPose(skeleton);
    expect(sampleClip(clip, skeleton, 0, pose)).toBe(pose);
    expect(Array.from(pose.translations)).toEqual([0, 1, 0, 7, 8, 9]);
    expect(Array.from(pose.scales)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(Array.from(pose.rotations)).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
  });
});
