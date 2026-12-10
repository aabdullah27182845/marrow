import { describe, expect, it } from 'vitest';
import { computeSkinMatrices, computeWorld, createPose } from '@marrow/core';
import { createTentacle } from '../src/tentacle.js';
import { skinVertices } from '../src/skinning.js';

describe('createTentacle', () => {
  const asset = createTentacle({ joints: 5, segment: 0.5, sides: 8, ringsPerSegment: 2 });
  const [skeleton] = asset.skeletons;
  const [primitive] = asset.meshes[0].primitives;
  const vertices = primitive.positions.length / 3;

  it('builds a straight chain along +Y', () => {
    expect(skeleton.boneCount).toBe(5);
    expect(Array.from(skeleton.parents)).toEqual([-1, 0, 1, 2, 3]);
    expect(asset.length).toBe(2);
    const world = new Float32Array(16 * 5);
    computeWorld(skeleton, createPose(skeleton), world);
    expect(world[4 * 16 + 13]).toBeCloseTo(2, 6);
  });

  it('builds a closed, indexed triangle mesh', () => {
    expect(primitive.mode).toBe(4);
    expect(vertices).toBe(9 * 8 + 1);
    expect(primitive.indices.length % 3).toBe(0);
    expect(Math.max(...primitive.indices)).toBe(vertices - 1);
  });

  it('gives every vertex weights that sum to 1 on real joints', () => {
    for (let v = 0; v < vertices; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += primitive.weights[v * 4 + k];
        expect(primitive.joints[v * 4 + k]).toBeLessThan(5);
      }
      expect(sum).toBeCloseTo(1, 6);
    }
  });

  it('skins to its rest shape in the bind pose', () => {
    const world = new Float32Array(16 * 5);
    const skin = new Float32Array(16 * 5);
    computeWorld(skeleton, createPose(skeleton), world);
    computeSkinMatrices(skeleton, world, skin);
    const out = new Float32Array(primitive.positions.length);
    skinVertices(primitive.positions, primitive.joints, primitive.weights, skin, out);
    for (let i = 0; i < out.length; i++) expect(out[i]).toBeCloseTo(primitive.positions[i], 5);
  });

  it('has defaults that make a nine-joint tentacle', () => {
    const { skeletons, length } = createTentacle();
    expect(skeletons[0].boneCount).toBe(9);
    expect(length).toBeCloseTo(2.4, 9);
  });
});
