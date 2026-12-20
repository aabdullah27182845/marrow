import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createPose } from '@marrowjs/core';
import { createThreeSkeleton, createThreeSkeletonBridge, syncToThree } from '@marrowjs/three';
import { randomPose, randomSkeleton, seededRandom } from './helpers.js';

/** root → a → b, listed child-first, with a stray Group above the root. */
function unsortedSkeleton() {
  const [root, a, b] = ['root', 'a', 'b'].map((name) => Object.assign(new THREE.Bone(), { name }));
  root.position.set(0, 1, 0);
  a.position.set(0, 0.5, 0);
  a.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.4);
  b.position.set(0.2, 0.3, 0);
  b.scale.set(2, 2, 2);
  new THREE.Group().add(root);
  root.add(a);
  a.add(b);
  return new THREE.Skeleton([b, root, a]);
}

describe('createThreeSkeletonBridge', () => {
  it('reorders bones parent-first and reads the bind pose from them', () => {
    const bridge = createThreeSkeletonBridge(unsortedSkeleton());
    expect(bridge.skeleton.names).toEqual(['root', 'a', 'b']);
    expect(Array.from(bridge.skeleton.parents)).toEqual([-1, 0, 1]);
    expect(bridge.bones.map((bone) => bone.name)).toEqual(['root', 'a', 'b']);
    expect(Array.from(bridge.skeleton.bindTranslations)).toEqual([
      0,
      1,
      0,
      0,
      0.5,
      0,
      expect.closeTo(0.2, 6),
      expect.closeTo(0.3, 6),
      0,
    ]);
    expect(Array.from(bridge.skeleton.bindScales.subarray(6))).toEqual([2, 2, 2]);
    expect(bridge.skeleton.bindRotations[7]).toBeCloseTo(Math.cos(0.2), 6);
    expect(Array.from(bridge.pose.translations)).toEqual(
      Array.from(bridge.skeleton.bindTranslations),
    );
  });

  it("copies Three's inverse bind matrices in the new order", () => {
    const threeSkeleton = unsortedSkeleton();
    threeSkeleton.bones[1].parent.updateMatrixWorld(true);
    threeSkeleton.calculateInverses();
    const bridge = createThreeSkeletonBridge(threeSkeleton);
    expect(Array.from(bridge.skeleton.inverseBind.subarray(32, 48))).toEqual(
      threeSkeleton.boneInverses[0].elements.map((v) => expect.closeTo(v, 6)),
    );
  });

  it('round-trips a pose through applyPose and readPose', () => {
    const bridge = createThreeSkeletonBridge(createThreeSkeleton(randomSkeleton(seededRandom(9))));
    const pose = randomPose(seededRandom(10), bridge.skeleton);
    bridge.applyPose(pose);
    const back = bridge.readPose(createPose(bridge.skeleton));
    for (const key of ['translations', 'rotations', 'scales']) {
      Array.from(back[key]).forEach((v, i) => expect(v).toBeCloseTo(pose[key][i], 6));
    }
    bridge.applyPose();
    expect(bridge.readPose()).toBe(bridge.pose);
    expect(bridge.bones[3].position.x).toBeCloseTo(bridge.skeleton.bindTranslations[9], 6);
  });

  it('names unnamed bones by index and keeps repeated names unique', () => {
    const bones = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()];
    bones[1].name = 'x';
    bones[2].name = 'x';
    bones[0].add(bones[1], bones[2]);
    const bridge = createThreeSkeletonBridge(new THREE.Skeleton(bones));
    expect(bridge.skeleton.names).toEqual(['bone0', 'x', 'x2']);
  });

  it('builds default inverse bind matrices when Three has none', () => {
    const bridge = createThreeSkeletonBridge({ bones: [new THREE.Bone()], boneInverses: [] });
    expect(bridge.skeleton.inverseBind[0]).toBe(1);
  });

  it('rejects inputs without bones and bones separated by other objects', () => {
    expect(() => createThreeSkeletonBridge({ skeleton: { bones: [] } })).toThrow(/with bones/);
    expect(() => createThreeSkeletonBridge({})).toThrow(/with bones/);
    const [a, b] = [new THREE.Bone(), new THREE.Bone()];
    b.name = 'hand';
    const holder = new THREE.Object3D();
    a.add(holder);
    holder.add(b);
    expect(() => createThreeSkeletonBridge(new THREE.Skeleton([a, b]))).toThrow(/"hand".*non-bone/);
  });
});

describe('syncToThree', () => {
  it('writes matching bones by name and leaves the others alone', () => {
    const rand = seededRandom(11);
    const skeleton = randomSkeleton(rand, 6);
    const threeSkeleton = createThreeSkeleton(skeleton);
    const extra = new THREE.Bone();
    extra.name = 'extra';
    extra.position.set(7, 7, 7);
    const shuffled = new THREE.Skeleton([extra, ...threeSkeleton.bones.slice(1).reverse()]);
    const pose = randomPose(rand, skeleton);
    expect(syncToThree(skeleton, pose, shuffled)).toBe(shuffled);
    expect(extra.position.x).toBe(7);
    const b5 = shuffled.bones[1];
    expect(b5.name).toBe('b5');
    expect(b5.quaternion.w).toBeCloseTo(pose.rotations[23], 6);
    expect(b5.scale.y).toBeCloseTo(pose.scales[16], 6);
    expect(threeSkeleton.bones[0].position.x).toBeCloseTo(skeleton.bindTranslations[0], 6);
  });

  it('caches the name match per pair of skeletons', () => {
    const rand = seededRandom(12);
    const a = randomSkeleton(rand, 4);
    const b = randomSkeleton(rand, 5);
    const threeSkeleton = createThreeSkeleton(b);
    syncToThree(a, randomPose(rand, a), threeSkeleton);
    const pose = randomPose(rand, b);
    syncToThree(b, pose, threeSkeleton);
    expect(threeSkeleton.bones[4].position.z).toBeCloseTo(pose.translations[14], 6);
  });
});
