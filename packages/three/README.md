# @marrowjs/three

Connects Marrow skeletons and poses to Three.js. `three` is a peer dependency (0.150 or later), and the package depends only on `@marrowjs/core` otherwise.

## Animate a mesh that Three.js loaded

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createThreeSkeletonBridge } from '@marrowjs/three';
import { resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';

const gltf = await new GLTFLoader().loadAsync('hero.glb');
const mesh = gltf.scene.getObjectByProperty('isSkinnedMesh', true);
const bridge = createThreeSkeletonBridge(mesh); // { skeleton, pose, bones, applyPose, readPose }

function frame(time) {
  resetToBind(bridge.skeleton, bridge.pose);
  sampleClip(walk, bridge.skeleton, time, bridge.pose);
  bridge.applyPose(); // writes the bones; Three skins on the GPU when it renders
}
```

## Draw a Marrow skeleton with Three.js

```js
import { createThreeSkeleton, syncToThree } from '@marrowjs/three';

const threeSkeleton = createThreeSkeleton(skeleton); // bone i matches Marrow bone i
for (const bone of threeSkeleton.bones) if (!bone.parent) group.add(bone);
const mesh = new THREE.SkinnedMesh(geometry, material); // skinIndex from glTF joints
group.add(mesh);
mesh.bind(threeSkeleton, new THREE.Matrix4());

function frame() {
  syncToThree(skeleton, pose, threeSkeleton);
}
```

## API

| Export                                       | Notes                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `createThreeSkeletonBridge(source)`          | `source` is a `SkinnedMesh` or `Skeleton`. Returns `{ skeleton, pose, bones, threeSkeleton, applyPose(pose?), readPose(out?) }` |
| `syncToThree(skeleton, pose, threeSkeleton)` | Writes a pose into a Three skeleton, matching bones by name                                                                     |
| `createThreeSkeleton(skeleton)`              | A `THREE.Skeleton` with one bone per Marrow bone, in the bind pose, with Marrow's inverse bind matrices                         |

- `applyPose`, `readPose` and `syncToThree` only write local position, quaternion and scale, and allocate nothing. Three.js computes matrices and skinning when it renders.
- The bridge reads its bind pose from the bones' current local transforms, so create it before anything animates the mesh. It reorders bones parent-first when Three's order isn't, and `bones[i]` is the Three bone for Marrow bone `i`.
- Marrow world matrices are relative to the root bone's parent object. They equal `bone.matrixWorld` when that object is at the origin.
- `readPose` lets you mix in Three's own `AnimationMixer`: update the mixer, read the pose, adjust it with Marrow (IK, blending), then `applyPose`.
- Bones separated from their parent bone by a plain `Object3D` are rejected, since Marrow can't represent the extra transform.

Golden tests compare Marrow's world and skinning matrices with `THREE.Skeleton`'s for random skeletons, within 1e-5. See [ADR 0012](../../docs/adr/0012-adapters.md).

Full documentation: [docs/packages/three.md](https://github.com/aabdullah27182845/marrow/blob/main/docs/packages/three.md).
