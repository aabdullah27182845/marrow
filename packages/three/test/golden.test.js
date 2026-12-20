import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { computeSkinMatrices, computeWorld } from '@marrowjs/core';
import { createThreeSkeleton, createThreeSkeletonBridge, syncToThree } from '@marrowjs/three';
import { closeTo, randomPose, randomSkeleton, seededRandom } from './helpers.js';

const EPS = 1e-5;

/** Puts the skeleton's roots under a group, poses it, and updates Three's matrices. */
function threeWorld(threeSkeleton, group = new THREE.Group()) {
  for (const bone of threeSkeleton.bones) if (!bone.parent) group.add(bone);
  group.updateMatrixWorld(true);
  threeSkeleton.update();
  return group;
}

describe('golden: Marrow FK against THREE.Skeleton', () => {
  for (const seed of [1, 2, 3]) {
    it(`matches world and skinning matrices for random skeleton ${seed}`, () => {
      const rand = seededRandom(seed);
      const skeleton = randomSkeleton(rand);
      const pose = randomPose(rand, skeleton);
      const threeSkeleton = createThreeSkeleton(skeleton);
      syncToThree(skeleton, pose, threeSkeleton);
      threeWorld(threeSkeleton);

      const world = new Float32Array(16 * skeleton.boneCount);
      const skin = new Float32Array(16 * skeleton.boneCount);
      computeWorld(skeleton, pose, world);
      computeSkinMatrices(skeleton, world, skin);
      threeSkeleton.bones.forEach((bone, i) => {
        closeTo(expect, bone.matrixWorld.elements, world.subarray(i * 16, i * 16 + 16), EPS);
      });
      closeTo(expect, threeSkeleton.boneMatrices, skin, EPS);
    });
  }

  it('gives identity skinning matrices in the bind pose', () => {
    const skeleton = randomSkeleton(seededRandom(4), 12);
    const threeSkeleton = createThreeSkeleton(skeleton);
    threeWorld(threeSkeleton);
    const identity = new THREE.Matrix4().elements;
    for (let i = 0; i < 12; i++) {
      closeTo(expect, threeSkeleton.boneMatrices.subarray(i * 16, i * 16 + 16), identity, EPS);
    }
  });

  it("matches through a bridge, offset by the root parent's world matrix", () => {
    const rand = seededRandom(5);
    const source = createThreeSkeleton(randomSkeleton(rand, 20));
    const armature = new THREE.Group();
    armature.position.set(1, 2, 3);
    armature.rotation.set(0.3, -0.7, 0.2);
    threeWorld(source, armature);
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    mesh.bind(source);
    const bridge = createThreeSkeletonBridge(mesh);
    const pose = randomPose(rand, bridge.skeleton);
    bridge.applyPose(pose);
    armature.updateMatrixWorld(true);

    const world = new Float32Array(16 * 20);
    computeWorld(bridge.skeleton, pose, world);
    const offset = new THREE.Matrix4();
    bridge.bones.forEach((bone, i) => {
      offset.fromArray(world, i * 16).premultiply(armature.matrixWorld);
      closeTo(expect, bone.matrixWorld.elements, offset.elements, EPS);
    });
  });
});
