import { describe, expect, it } from 'vitest';
import {
  computeSkinMatrices,
  computeWorld,
  createPose,
  createSkeleton,
  mat4,
  quat,
} from '@marrowjs/core';
import { expectClose, seededRandom } from './helpers.js';
import { makeTreeSkeleton } from './fixtures.js';

const S = Math.SQRT1_2;
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Three bones along +X, one metre apart. */
const chain = createSkeleton({
  names: ['root', 'mid', 'tip'],
  parents: [-1, 0, 1],
  bindTranslations: [0, 0, 0, 1, 0, 0, 1, 0, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
});

describe('computeWorld', () => {
  it('computes a 3-bone chain with known rotations', () => {
    const pose = createPose(chain);
    pose.rotations.set([0, 0, S, S], 0); // root: 90° about Z
    pose.rotations.set([0, 0, S, S], 4); // mid: another 90° about Z
    const out = new Float32Array(48);
    expect(computeWorld(chain, pose, out)).toBe(out);
    // Root stays at the origin, rotated 90°.
    expectClose(out.subarray(0, 16), [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    // Mid sits at Rz90 * (1,0,0) = (0,1,0) and is rotated 180°.
    expectClose(out.subarray(16, 32), [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1]);
    // Tip sits at (0,1,0) + Rz180 * (1,0,0) = (-1,1,0), also rotated 180°.
    expectClose(out.subarray(32, 48), [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1]);
  });

  it('matches a manual mat4.compose chain on a branched, scaled skeleton', () => {
    const sk = makeTreeSkeleton(31, 7);
    const pose = createPose(sk);
    const rand = seededRandom(99);
    for (let i = 0; i < sk.boneCount; i++) {
      const q = quat.normalize([0, 0, 0, 0], [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand()]);
      pose.rotations.set(q, i * 4);
    }
    const out = computeWorld(sk, pose, new Float32Array(16 * sk.boneCount));

    const expected = [];
    for (let i = 0; i < sk.boneCount; i++) {
      const local = mat4.compose(
        mat4.create(),
        pose.translations.subarray(i * 3, i * 3 + 3),
        pose.rotations.subarray(i * 4, i * 4 + 4),
        pose.scales.subarray(i * 3, i * 3 + 3),
      );
      const p = sk.parents[i];
      expected[i] = p < 0 ? local : mat4.multiply(mat4.create(), expected[p], local);
      expectClose(out.subarray(i * 16, i * 16 + 16), expected[i], 1e-5);
    }
  });

  it('treats every root independently', () => {
    const sk = createSkeleton({
      names: ['a', 'b'],
      parents: [-1, -1],
      bindTranslations: [1, 0, 0, 0, 2, 0],
      bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
    });
    const out = computeWorld(sk, createPose(sk), new Float32Array(32));
    expect(Array.from(out.subarray(12, 15))).toEqual([1, 0, 0]);
    expect(Array.from(out.subarray(28, 31))).toEqual([0, 2, 0]);
  });
});

describe('computeSkinMatrices', () => {
  it('is the identity for every bone in the bind pose', () => {
    const sk = makeTreeSkeleton(15, 3);
    const world = computeWorld(sk, createPose(sk), new Float32Array(16 * sk.boneCount));
    const out = new Float32Array(16 * sk.boneCount);
    expect(computeSkinMatrices(sk, world, out)).toBe(out);
    for (let i = 0; i < sk.boneCount; i++) {
      expectClose(out.subarray(i * 16, i * 16 + 16), I, 1e-5);
    }
  });

  it('equals world * inverseBind, also when writing over the world matrices', () => {
    const pose = createPose(chain);
    pose.rotations.set([0, 0, S, S], 4);
    const world = computeWorld(chain, pose, new Float32Array(48));
    const expected = [];
    for (let i = 0; i < 3; i++) {
      expected.push(
        ...mat4.multiply(
          mat4.create(),
          world.subarray(i * 16, i * 16 + 16),
          chain.inverseBind.subarray(i * 16, i * 16 + 16),
        ),
      );
    }
    expectClose(computeSkinMatrices(chain, world, new Float32Array(48)), expected);
    expectClose(computeSkinMatrices(chain, world, world), expected);
    // Mid rotates 90° about its own joint at (1,0,0): skinned point (2,0,0) lands at (1,1,0).
    const m = world.subarray(16, 32);
    expectClose([m[0] * 2 + m[12], m[1] * 2 + m[13], m[2] * 2 + m[14]], [1, 1, 0]);
  });
});
