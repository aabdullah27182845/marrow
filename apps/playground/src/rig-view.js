import * as THREE from 'three';
import { computeWorld, createPose, resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { createThreeSkeleton, syncToThree } from '@marrowjs/three';

const BONE_COLOR = 0xffb347;

/**
 * Three.js objects for one loaded asset: skinned meshes and a bone overlay. Meshes skin on the
 * GPU through a `THREE.Skeleton` built by `@marrowjs/three`; the overlay draws Marrow's own world
 * matrices. Everything per frame goes through preallocated buffers. `update` poses the rig from a clip;
 * callers that pose `pose` themselves call `draw` instead.
 * @param {ReturnType<typeof import('@marrowjs/gltf').loadGLTF>} asset
 * @param {{ color?: number }} [options] Mesh colour.
 */
export function createRigView(asset, { color = 0x9fb8d6 } = {}) {
  const group = new THREE.Group();
  const skeleton = asset.skeletons[0];
  const pose = skeleton ? createPose(skeleton) : null;
  const world = skeleton ? new Float32Array(16 * skeleton.boneCount) : null;
  const threeSkeleton = skeleton ? createThreeSkeleton(skeleton) : null;
  if (threeSkeleton) for (const bone of threeSkeleton.bones) if (!bone.parent) group.add(bone);

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  for (const mesh of asset.meshes) {
    for (const primitive of mesh.primitives) {
      if (primitive.mode !== 4) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(primitive.positions, 3));
      if (primitive.normals) {
        geometry.setAttribute('normal', new THREE.BufferAttribute(primitive.normals, 3));
      }
      if (primitive.indices) geometry.setIndex(new THREE.BufferAttribute(primitive.indices, 1));
      if (!primitive.normals) geometry.computeVertexNormals();
      if (threeSkeleton && mesh.skin === 0 && primitive.joints) {
        geometry.setAttribute('skinIndex', new THREE.BufferAttribute(primitive.joints, 4));
        geometry.setAttribute('skinWeight', new THREE.BufferAttribute(primitive.weights, 4));
        const skinned = new THREE.SkinnedMesh(geometry, material);
        // Animated limbs leave the bind-pose bounding sphere, so culling would hide them.
        skinned.frustumCulled = false;
        skinned.bind(threeSkeleton, new THREE.Matrix4());
        group.add(skinned);
      } else {
        group.add(new THREE.Mesh(geometry, material));
      }
    }
  }

  let bones = null;
  let bonePositions = null;
  if (skeleton) {
    const segments = Array.from(skeleton.parents).filter((p) => p >= 0).length;
    bonePositions = new Float32Array(Math.max(segments, 1) * 6);
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(bonePositions, 3));
    const lineMaterial = new THREE.LineBasicMaterial({ color: BONE_COLOR, depthTest: false });
    bones = new THREE.LineSegments(lineGeometry, lineMaterial);
    bones.renderOrder = 1;
    const joints = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(skeleton.boneCount * 3), 3),
      ),
      new THREE.PointsMaterial({
        color: BONE_COLOR,
        size: 7,
        sizeAttenuation: false,
        depthTest: false,
      }),
    );
    joints.renderOrder = 2;
    bones.add(joints);
    group.add(bones);
  }

  update(-1, 0, true);
  const bounds = new THREE.Box3();
  for (const child of group.children) {
    if (child.geometry)
      bounds.union(new THREE.Box3().setFromBufferAttribute(child.geometry.attributes.position));
  }

  /**
   * Poses the rig at `time` of clip `clipIndex` (or the bind pose if there is no clip).
   * @param {number} clipIndex
   * @param {number} time
   * @param {boolean} loop
   */
  function update(clipIndex, time, loop) {
    if (!skeleton) return;
    resetToBind(skeleton, pose);
    const clip = asset.clips[clipIndex];
    if (clip) sampleClip(clip, skeleton, time, pose, loop ? LOOP : ONCE);
    draw();
  }

  /** Poses the Three bones and moves the bone overlay to match `pose`. */
  function draw() {
    if (!skeleton) return;
    syncToThree(skeleton, pose, threeSkeleton);
    computeWorld(skeleton, pose, world);

    const jointPositions = bones.children[0].geometry.attributes.position;
    let s = 0;
    for (let i = 0; i < skeleton.boneCount; i++) {
      jointPositions.array[i * 3] = world[i * 16 + 12];
      jointPositions.array[i * 3 + 1] = world[i * 16 + 13];
      jointPositions.array[i * 3 + 2] = world[i * 16 + 14];
      const p = skeleton.parents[i];
      if (p < 0) continue;
      bonePositions[s++] = world[p * 16 + 12];
      bonePositions[s++] = world[p * 16 + 13];
      bonePositions[s++] = world[p * 16 + 14];
      bonePositions[s++] = world[i * 16 + 12];
      bonePositions[s++] = world[i * 16 + 13];
      bonePositions[s++] = world[i * 16 + 14];
    }
    jointPositions.needsUpdate = true;
    bones.geometry.attributes.position.needsUpdate = true;
  }

  /** @param {boolean} meshVisible @param {boolean} bonesVisible */
  function setVisibility(meshVisible, bonesVisible) {
    for (const child of group.children) {
      if (child.isMesh) child.visible = meshVisible;
    }
    if (bones) bones.visible = bonesVisible;
  }

  function dispose() {
    group.traverse((object) => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    threeSkeleton?.dispose();
  }

  return { group, bounds, pose, update, draw, setVisibility, dispose };
}

const LOOP = { loop: true };
const ONCE = { loop: false };
