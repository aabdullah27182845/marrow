import { describe, expect, it } from 'vitest';
import { computeSkinMatrices, computeWorld, createPose, resetToBind } from '@marrow/core';
import { sampleClip } from '@marrow/anim';
import { createBiped } from '../src/biped.js';
import { createBipedClips } from '../src/biped-clips.js';
import { skinVertices } from '../src/skinning.js';

describe('createBiped', () => {
  const { skeleton, meshes } = createBiped();
  const [primitive] = meshes[0].primitives;
  const vertices = primitive.positions.length / 3;

  it('builds a 16-bone humanoid standing on the ground', () => {
    expect(skeleton.boneCount).toBe(16);
    const world = new Float32Array(16 * 16);
    computeWorld(skeleton, createPose(skeleton), world);
    const height = (name) => world[skeleton.indexOf(name) * 16 + 13];
    expect(height('footL')).toBeCloseTo(0.06, 6);
    expect(height('head')).toBeGreaterThan(1.5);
    let lowest = Infinity;
    for (let v = 0; v < vertices; v++) lowest = Math.min(lowest, primitive.positions[v * 3 + 1]);
    expect(lowest).toBeCloseTo(0.005, 6);
  });

  it('gives every bone one closed box of outward-facing triangles', () => {
    expect(vertices).toBe(16 * 24);
    expect(primitive.indices.length).toBe(16 * 36);
    expect(new Set(Array.from(primitive.joints).filter((_, i) => i % 4 === 0)).size).toBe(16);
    // Each box's centre lies behind every one of its triangles.
    for (let box = 0; box < 16; box++) {
      const centre = [0, 0, 0];
      for (let v = box * 24; v < box * 24 + 24; v++) {
        for (let k = 0; k < 3; k++) centre[k] += primitive.positions[v * 3 + k] / 24;
      }
      for (let t = box * 36; t < box * 36 + 36; t += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => primitive.indices[t + j]);
        const p = (i) => Array.from(primitive.positions.subarray(i * 3, i * 3 + 3));
        const [pa, pb, pc] = [p(a), p(b), p(c)];
        const e1 = pb.map((x, k) => x - pa[k]);
        const e2 = pc.map((x, k) => x - pa[k]);
        const n = [
          e1[1] * e2[2] - e1[2] * e2[1],
          e1[2] * e2[0] - e1[0] * e2[2],
          e1[0] * e2[1] - e1[1] * e2[0],
        ];
        const out = pa.map((x, k) => x - centre[k]);
        expect(n[0] * out[0] + n[1] * out[1] + n[2] * out[2]).toBeGreaterThan(0);
      }
    }
  });

  it('skins to its rest shape in the bind pose', () => {
    const world = new Float32Array(16 * 16);
    const skin = new Float32Array(16 * 16);
    computeWorld(skeleton, createPose(skeleton), world);
    computeSkinMatrices(skeleton, world, skin);
    const out = new Float32Array(primitive.positions.length);
    skinVertices(primitive.positions, primitive.joints, primitive.weights, skin, out);
    for (let i = 0; i < out.length; i++) expect(out[i]).toBeCloseTo(primitive.positions[i], 5);
  });
});

describe('createBipedClips', () => {
  const { skeleton } = createBiped();
  const clips = createBipedClips();

  it('makes idle, walk, run and wave clips that target real bones', () => {
    expect(Object.keys(clips)).toEqual(['idle', 'walk', 'run', 'wave']);
    for (const clip of Object.values(clips)) {
      for (const track of clip.tracks)
        expect(skeleton.indexOf(track.bone)).toBeGreaterThanOrEqual(0);
    }
    expect(clips.run.duration).toBeLessThan(clips.walk.duration);
  });

  it('loops seamlessly: the first and last keyframes match', () => {
    for (const clip of Object.values(clips)) {
      for (const { values, stride, times } of clip.tracks) {
        const last = (times.length - 1) * stride;
        expect(Array.from(values.subarray(last, last + stride))).toEqual(
          Array.from(values.subarray(0, stride)).map((v) => expect.closeTo(v, 6)),
        );
      }
    }
  });

  it('swings the legs opposite each other in the walk', () => {
    const pose = createPose(skeleton);
    resetToBind(skeleton, pose);
    sampleClip(clips.walk, skeleton, 0.25, pose);
    const pitch = (name) => {
      const o = skeleton.indexOf(name) * 4;
      return 2 * Math.atan2(pose.rotations[o], pose.rotations[o + 3]);
    };
    expect(pitch('thighL')).toBeLessThan(-0.3); // forward
    expect(pitch('thighR')).toBeGreaterThan(0.3); // back
  });
});
