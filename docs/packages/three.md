# @marrowjs/three

Connects Marrow skeletons and poses to Three.js. `three` 0.150 or later is a peer dependency; otherwise the package depends only on `@marrowjs/core`.

```sh
npm install @marrowjs/three @marrowjs/core three
```

There are two directions to work in: animate a mesh that Three.js loaded, or draw a Marrow skeleton with Three.js.

## Animate a mesh that Three.js loaded

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createThreeSkeletonBridge } from '@marrowjs/three';
import { resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { solveLookAt } from '@marrowjs/ik';

const gltf = await new GLTFLoader().loadAsync('hero.glb');
scene.add(gltf.scene);
const mesh = gltf.scene.getObjectByProperty('isSkinnedMesh', true);
const bridge = createThreeSkeletonBridge(mesh); // create it before anything animates the mesh
const head = bridge.skeleton.indexOf('Head');

function frame(time) {
  resetToBind(bridge.skeleton, bridge.pose);
  sampleClip(walk, bridge.skeleton, time, bridge.pose);
  solveLookAt(bridge.skeleton, bridge.pose, { bone: head, target: cameraPosition });
  bridge.applyPose(); // writes the bones; Three skins on the GPU when it renders
  renderer.render(scene, camera);
}
```

The bridge returns:

| Field              | Notes                                                                                |
| ------------------ | ------------------------------------------------------------------------------------ |
| `skeleton`         | A Marrow skeleton with the same bones, reordered parent-first if needed              |
| `pose`             | A pose of it, starting in the bind pose                                              |
| `bones`            | The Three bones; `bones[i]` is Marrow bone `i`                                       |
| `threeSkeleton`    | The wrapped `THREE.Skeleton`                                                         |
| `applyPose(pose?)` | Writes a pose (default `bridge.pose`) into the bones' position, quaternion and scale |
| `readPose(out?)`   | Reads the bones' current local transforms into a pose (default `bridge.pose`)        |

`readPose` lets Marrow post-process Three's own animation: update an `AnimationMixer`, call `readPose()`, run IK or blending on `bridge.pose`, then `applyPose()`.

## Draw a Marrow skeleton with Three.js

When the skeleton comes from Marrow (`@marrowjs/gltf`, procedural code, a retargeter), build a matching `THREE.Skeleton` once and sync the pose into it every frame:

```js
import * as THREE from 'three';
import { createThreeSkeleton, syncToThree } from '@marrowjs/three';

const threeSkeleton = createThreeSkeleton(skeleton); // bone i is Marrow bone i
const group = new THREE.Group();
for (const bone of threeSkeleton.bones) if (!bone.parent) group.add(bone);

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(primitive.positions, 3));
geometry.setAttribute('normal', new THREE.BufferAttribute(primitive.normals, 3));
geometry.setAttribute('skinIndex', new THREE.BufferAttribute(primitive.joints, 4));
geometry.setAttribute('skinWeight', new THREE.BufferAttribute(primitive.weights, 4));
geometry.setIndex(new THREE.BufferAttribute(primitive.indices, 1));
const mesh = new THREE.SkinnedMesh(geometry, material);
mesh.frustumCulled = false; // animated limbs leave the bind-pose bounds
group.add(mesh);
mesh.bind(threeSkeleton, new THREE.Matrix4());

function frame() {
  syncToThree(skeleton, pose, threeSkeleton);
}
```

`syncToThree(skeleton, pose, threeSkeleton)` matches bones by name, so it also works on skeletons built separately. Bones present on only one side are left alone. The match is worked out once per pair of skeletons and cached. The playground's `apps/playground/src/rig-view.js` is a complete example.

## Details

- `applyPose`, `readPose` and `syncToThree` write only local position, quaternion and scale, and allocate nothing. Three.js computes world and skinning matrices when it renders.
- The bridge reads its bind pose from the bones' current local transforms and copies Three's inverse bind matrices.
- Unnamed bones are called `bone<index>`; repeated names get the index appended.
- Marrow world matrices are relative to the root bone's parent object. They equal `bone.matrixWorld` when that object sits at the origin.
- Bones separated from their parent bone by a plain `Object3D` are rejected with an error, because Marrow can't represent the extra transform.

## Correctness and cost

Golden tests compare Marrow's world and skinning matrices with `THREE.Skeleton`'s for random 40-bone skeletons with non-uniform scale, and through a bridge under a rotated, offset parent, within 1e-5.

For 100 bones on an i7-1165G7 with Node 24, `syncToThree` takes about 11 µs. Most of that is Three's own setters, which also update each bone's Euler angles. Three's `updateMatrixWorld` plus `skeleton.update` takes about 16 µs, against 20 µs for Marrow's `computeWorld` plus `computeSkinMatrices`. When rendering with Three, let Three compute the matrices and use Marrow's FK only where you need world positions yourself. See [ADR 0012](../adr/0012-adapters.md).
