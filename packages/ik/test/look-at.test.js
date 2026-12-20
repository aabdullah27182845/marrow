import { describe, expect, it } from 'vitest';
import { computeWorld, mat4, quat, vec3 } from '@marrowjs/core';
import { solveLookAt } from '@marrowjs/ik';
import {
  copyPose,
  positionsOf,
  randomChainSkeleton,
  randomPose,
  randomUnit,
  seededRandom,
} from './helpers.js';

const CASES = 200;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angleBetween = (a, b) =>
  Math.acos(Math.min(1, dot(a, b) / Math.hypot(...a) / Math.hypot(...b)));

function worldRotation(skeleton, pose, bone) {
  const world = computeWorld(skeleton, pose, new Float32Array(16 * skeleton.boneCount));
  const m = world.subarray(bone * 16, bone * 16 + 16);
  return Array.from(mat4.decompose(vec3.create(), quat.create(), vec3.create(), m));
}

const rotate = (q, v) => Array.from(quat.rotateVec3(vec3.create(), q, v));

/** A random bone (the head) in a random pose, with random forward and up axes. */
function randomHead(rand) {
  const { skeleton, chain } = randomChainSkeleton(rand, 3, true);
  const pose = randomPose(rand, skeleton, chain, 1);
  const bone = chain[1];
  const forward = randomUnit(rand);
  let up = randomUnit(rand);
  while (angleBetween(forward, up) < 0.2 || angleBetween(forward, up) > Math.PI - 0.2) {
    up = randomUnit(rand);
  }
  const position = positionsOf(skeleton, pose, [bone])[0];
  const target = position.map((x, i) => x + randomUnit(rand)[i] * (0.5 + rand() * 3));
  return { skeleton, pose, bone, forward, up, position, target };
}

describe('solveLookAt', () => {
  it(`aims forward at the target and rolls up toward +Y over ${CASES} seeded cases`, () => {
    const rand = seededRandom(31);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, pose, bone, forward, up, position, target } = randomHead(rand);
      expect(solveLookAt(skeleton, pose, { bone, target, forward, up }), `case ${c}`).toBe(true);

      const q = worldRotation(skeleton, pose, bone);
      const toTarget = target.map((x, i) => x - position[i]);
      expect(angleBetween(rotate(q, forward), toTarget), `case ${c} aim`).toBeLessThan(1e-4);

      // Up, seen along the aim line, points the same way as world up.
      const d = toTarget.map((x) => x / Math.hypot(...toTarget));
      const flat = (v) => v.map((x, i) => x - d[i] * dot(v, d));
      const worldUp = flat([0, 1, 0]);
      if (Math.hypot(...worldUp) < 1e-3) continue;
      expect(angleBetween(flat(rotate(q, up)), worldUp), `case ${c} roll`).toBeLessThan(1e-3);
      expect(positionsOf(skeleton, pose, [bone])[0], 'the bone does not move').toEqual(position);
    }
  });

  it(`turns at most maxAngle from the incoming pose over ${CASES} seeded cases`, () => {
    const rand = seededRandom(32);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, pose, bone, forward, up, target } = randomHead(rand);
      const before = worldRotation(skeleton, pose, bone);
      const maxAngle = rand() * 1.5;
      const reached = solveLookAt(skeleton, pose, { bone, target, forward, up, maxAngle });
      const after = worldRotation(skeleton, pose, bone);
      const turn = 2 * Math.acos(Math.min(1, Math.abs(dot(before, after) + before[3] * after[3])));
      expect(turn, `case ${c}`).toBeLessThan(maxAngle + 1e-4);
      if (!reached)
        expect(turn, `case ${c} uses the full allowance`).toBeGreaterThan(maxAngle - 1e-3);
    }
  });

  it(`leaves the pose unchanged at weight 0 over ${CASES} cases`, () => {
    const rand = seededRandom(33);
    for (let c = 0; c < CASES; c++) {
      const { skeleton, pose, bone, forward, up, target } = randomHead(rand);
      const before = copyPose(pose);
      solveLookAt(skeleton, pose, { bone, target, forward, up, weight: 0 });
      expect(copyPose(pose)).toEqual(before);
    }
  });

  it('does nothing when the target is at the bone', () => {
    const rand = seededRandom(34);
    const { skeleton, pose, bone, position } = randomHead(rand);
    const before = copyPose(pose);
    expect(solveLookAt(skeleton, pose, { bone, target: position })).toBe(false);
    expect(copyPose(pose)).toEqual(before);
  });

  it('uses +Z forward and +Y up by default', () => {
    const rand = seededRandom(35);
    const { skeleton, pose, bone, position } = randomHead(rand);
    const target = [position[0] + 1, position[1], position[2]];
    expect(solveLookAt(skeleton, pose, { bone, target })).toBe(true);
    const q = worldRotation(skeleton, pose, bone);
    expect(angleBetween(rotate(q, [0, 0, 1]), [1, 0, 0])).toBeLessThan(1e-4);
    expect(angleBetween(rotate(q, [0, 1, 0]), [0, 1, 0])).toBeLessThan(1e-4);
  });
});
