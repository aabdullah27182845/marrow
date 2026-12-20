import { bench, describe } from 'vitest';
import * as THREE from 'three';
import { computeSkinMatrices, computeWorld } from '@marrowjs/core';
import { createThreeSkeleton, syncToThree } from '@marrowjs/three';
import { randomPose, randomSkeleton, seededRandom } from './helpers.js';

const BONES = 100;
const rand = seededRandom(14);
const skeleton = randomSkeleton(rand, BONES);
const pose = randomPose(rand, skeleton);
const threeSkeleton = createThreeSkeleton(skeleton);
const group = new THREE.Group();
for (const bone of threeSkeleton.bones) if (!bone.parent) group.add(bone);
const world = new Float32Array(16 * BONES);
const skin = new Float32Array(16 * BONES);

describe(`${BONES} bones`, () => {
  bench('syncToThree', () => {
    syncToThree(skeleton, pose, threeSkeleton);
  });
  bench('Marrow: computeWorld + computeSkinMatrices', () => {
    computeWorld(skeleton, pose, world);
    computeSkinMatrices(skeleton, world, skin);
  });
  bench('Three: updateMatrixWorld + skeleton.update', () => {
    group.updateMatrixWorld(true);
    threeSkeleton.update();
  });
});
