import * as THREE from 'three';
import { computeSkinMatrices, computeWorld, createPose, resetToBind } from '@marrow/core';
import { sampleClip } from '@marrow/anim';
import { skinVertices } from './skinning.js';

const BONE_COLOR = 0xffb347;

/**
 * Three.js objects for one loaded asset: skinned meshes (CPU skinning) and a bone overlay.
 * Everything per frame goes through preallocated buffers. `update` poses the rig from a clip;
 * callers that pose `pose` themselves call `draw` instead.
 * @param {ReturnType<typeof import('@marrow/gltf').loadGLTF>} asset
 * @param {{ color?: number }} [options] Mesh colour.
 */
export function createRigView(asset, { color = 0x9fb8d6 } = {}) {
  const group = new THREE.Group();
  const skeleton = asset.skeletons[0];
  const pose = skeleton ? createPose(skeleton) : null;
  const world = skeleton ? new Float32Array(16 * skeleton.boneCount) : null;
  const skin = skeleton ? new Float32Array(16 * skeleton.boneCount) : null;

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const skinned = [];
  for (const mesh of asset.meshes) {
    for (const primitive of mesh.primitives) {
      if (primitive.mode !== 4) continue;
      const geometry = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(primitive.positions.slice(), 3);
      geometry.setAttribute('position', positions);
      if (primitive.normals) {
        geometry.setAttribute('normal', new THREE.BufferAttribute(primitive.normals.slice(), 3));
      }
      if (primitive.indices) geometry.setIndex(new THREE.BufferAttribute(primitive.indices, 1));
      if (!primitive.normals) geometry.computeVertexNormals();
      group.add(new THREE.Mesh(geometry, material));
      if (skeleton && mesh.skin === 0 && primitive.joints) {
        positions.setUsage(THREE.DynamicDrawUsage);
        skinned.push({ primitive, geometry });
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
  const bounds = new THREE.Box3().setFromObject(group);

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

  /** Skins the meshes and moves the bone overlay to match `pose`. */
  function draw() {
    if (!skeleton) return;
    computeWorld(skeleton, pose, world);
    computeSkinMatrices(skeleton, world, skin);

    for (const { primitive, geometry } of skinned) {
      const position = geometry.attributes.position;
      skinVertices(primitive.positions, primitive.joints, primitive.weights, skin, position.array);
      position.needsUpdate = true;
      if (primitive.normals) {
        const normal = geometry.attributes.normal;
        skinVertices(primitive.normals, primitive.joints, primitive.weights, skin, normal.array, 0);
        normal.needsUpdate = true;
      }
      geometry.computeBoundingSphere();
    }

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
      if (child !== bones) child.visible = meshVisible;
    }
    if (bones) bones.visible = bonesVisible;
  }

  function dispose() {
    group.traverse((object) => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
  }

  return { group, bounds, pose, update, draw, setVisibility, dispose };
}

const LOOP = { loop: true };
const ONCE = { loop: false };
