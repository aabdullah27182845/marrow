import { describe, expect, it } from 'vitest';
import { createClip } from '@marrowjs/anim';
import { resolveTrackBones } from '../src/clip.js';

const track = (overrides = {}) => ({
  bone: 'hip',
  path: 'translation',
  times: [0, 1],
  values: [0, 0, 0, 1, 1, 1],
  ...overrides,
});

describe('createClip', () => {
  it('copies tracks into typed arrays and computes the duration', () => {
    const input = track({ times: [0, 0.5, 2.5], values: new Array(9).fill(0) });
    const clip = createClip({
      name: 'walk',
      tracks: [input, track({ path: 'rotation', values: [0, 0, 0, 1, 0, 0, 0, 1] })],
    });
    expect(clip.name).toBe('walk');
    expect(clip.duration).toBe(2.5);
    const [t] = clip.tracks;
    expect(t.times).toBeInstanceOf(Float32Array);
    expect(t.values).toBeInstanceOf(Float32Array);
    expect(t.interpolation).toBe('linear');
    expect(t.stride).toBe(3);
    expect(clip.tracks[1].stride).toBe(4);
    input.times[2] = 100;
    expect(t.times[2]).toBe(2.5);
    expect(Object.isFrozen(clip) && Object.isFrozen(clip.tracks) && Object.isFrozen(t)).toBe(true);
  });

  it('accepts cubic tracks with three values per keyframe', () => {
    const clip = createClip({
      tracks: [track({ interpolation: 'cubic', values: new Array(18).fill(0) })],
    });
    expect(clip.name).toBe('');
    expect(clip.tracks[0].interpolation).toBe('cubic');
  });

  it('gives an empty clip zero duration', () => {
    expect(createClip({ tracks: [] }).duration).toBe(0);
  });

  it.each([
    ['tracks is not an array', { tracks: null }, /tracks must be an array/],
    ['bad bone', { tracks: [track({ bone: -1 })] }, /bone must be a bone index or a non-empty/],
    ['empty bone name', { tracks: [track({ bone: '' })] }, /bone must be/],
    ['bad path', { tracks: [track({ path: 'weights' })] }, /path must be translation/],
    [
      'bad interpolation',
      { tracks: [track({ interpolation: 'CUBICSPLINE' })] },
      /interpolation must be step, linear or cubic/,
    ],
    ['no keyframes', { tracks: [track({ times: [], values: [] })] }, /has no keyframes/],
    [
      'unsorted times',
      { tracks: [track({ times: [0, 0], values: new Array(6).fill(0) })] },
      /strictly increasing \(at keyframe 1\)/,
    ],
    [
      'wrong value count',
      { tracks: [track({ values: [0, 0, 0] })] },
      /tracks\[0\]\.values must have length 6 for 2 linear translation keyframes, got 3/,
    ],
    [
      'linear-sized cubic values',
      { tracks: [track({ interpolation: 'cubic' })] },
      /must have length 18/,
    ],
  ])('rejects %s', (_label, data, message) => {
    expect(() => createClip(data)).toThrow(message);
  });
});

describe('resolveTrackBones', () => {
  const skeleton = { boneCount: 2, indexOf: (name) => ['hip', 'knee'].indexOf(name) };

  it('maps names and indices to bones, -1 when missing, and caches the result', () => {
    const clip = createClip({
      tracks: [
        track({ bone: 'knee' }),
        track({ bone: 'nope' }),
        track({ bone: 0 }),
        track({ bone: 5 }),
      ],
    });
    const bones = resolveTrackBones(clip, skeleton);
    expect(Array.from(bones)).toEqual([1, -1, 0, -1]);
    expect(resolveTrackBones(clip, skeleton)).toBe(bones);
    const other = { boneCount: 1, indexOf: () => 0 };
    expect(Array.from(resolveTrackBones(clip, other))).toEqual([0, 0, 0, -1]);
  });
});
