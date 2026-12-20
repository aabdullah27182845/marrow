# Marrow

**The skeleton inside your animation stack.**

Marrow is an open source JavaScript library for skeletal rigging and animation. It covers forward kinematics, inverse kinematics, clip sampling, blending, state machines and retargeting. It does not depend on any framework, and it comes with thin adapters for Three.js and React.

Marrow is not a renderer and not an authoring tool. It takes a skeleton and some animation data, and gives you back poses and skinning matrices. You draw them with whatever you like.

> **Status: v0.1.0, ready to publish.** All packages are versioned `0.1.0` with changelogs, but nothing is on npm yet. Until it is, use Marrow from a clone (see [Contributing](#contributing)). The API may still change before `1.0`.

---

## Why Marrow

- **Framework-agnostic core.** The maths, IK, animation and glTF packages have **no third-party runtime dependencies**. Three.js and React are only used by their own adapter packages.
- **Built for the frame loop.** Per-frame functions take an `out` argument and allocate nothing, so the garbage collector stays out of your way.
- **Typed arrays all the way down.** Poses, matrices and keyframes are stored in `Float32Array` and `Int16Array`.
- **glTF conventions.** Y is up, -Z is forward, quaternions are `[x, y, z, w]`, matrices are column-major, and units are metres and radians. Assets from Blender, Mixamo and most other tools work without conversion.
- **Plain JavaScript.** It is written in ES2022 modules with JSDoc types and ships as source with no build step. Your editor still gets full type hints.

## Packages

| Package           | What it does                                                              |
| ----------------- | ------------------------------------------------------------------------- |
| `@marrowjs/core`  | vec3, quat and mat4 maths, skeletons, poses, forward kinematics, skinning |
| `@marrowjs/ik`    | Two-bone, CCD, FABRIK and look-at solvers, plus joint constraints         |
| `@marrowjs/anim`  | Clips, sampling, blending, blend trees, state machines, retargeting       |
| `@marrowjs/gltf`  | A small `.gltf` / `.glb` parser for skins and animations                  |
| `@marrowjs/three` | Connects Marrow skeletons and poses to `THREE.Skeleton` and `SkinnedMesh` |
| `@marrowjs/react` | Hooks and providers that keep per-frame data out of React state           |

There is also `apps/playground`, a Vite and React app for trying every feature in the browser.

## Quick start

```sh
npm install @marrowjs/core @marrowjs/anim @marrowjs/gltf
```

```js
import { computeWorld, createPose, resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { loadGLTF } from '@marrowjs/gltf';

const { skeletons, clips } = loadGLTF(await (await fetch('hero.glb')).arrayBuffer());
const pose = createPose(skeletons[0]);
const world = new Float32Array(16 * skeletons[0].boneCount); // allocate once, reuse every frame

function frame(time) {
  sampleClip(clips[0], skeletons[0], time, resetToBind(skeletons[0], pose));
  computeWorld(skeletons[0], pose, world); // or computeSkinMatrices for GPU skinning
}
```

That's a skinned character's world matrices every frame, with no per-frame allocation. [docs/packages/core.md](./docs/packages/core.md) shows how to read joint positions from `world` and turn it into skinning matrices.

## With Three.js and IK

Load with Three's own `GLTFLoader`, then let Marrow animate the mesh: here a walk with the head turned toward the camera.

```js
import { resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { solveLookAt } from '@marrowjs/ik';
import { createThreeSkeletonBridge } from '@marrowjs/three';

const mesh = gltf.scene.getObjectByProperty('isSkinnedMesh', true);
const { skeleton, pose, applyPose } = createThreeSkeletonBridge(mesh);
const look = { bone: skeleton.indexOf('Head'), target: new Float64Array(3), maxAngle: 1.2 };

function frame(time) {
  resetToBind(skeleton, pose);
  sampleClip(walk, skeleton, time, pose);
  look.target.set(camera.position.toArray());
  solveLookAt(skeleton, pose, look);
  applyPose(); // Three skins on the GPU when it renders
}
```

The [playground](./apps/playground) shows every feature working together: clips, IK, blending and state machines, and retargeting between differently proportioned characters.

## Documentation

- **[Docs home](./docs/README.md)**, with one page per package: [core](./docs/packages/core.md), [ik](./docs/packages/ik.md), [anim](./docs/packages/anim.md), [gltf](./docs/packages/gltf.md), [three](./docs/packages/three.md) and [react](./docs/packages/react.md).
- **[Architecture](./docs/architecture.md)**: the packages, data model, frame pipeline and performance rules.
- **[Retargeting](./docs/retargeting.md)** and its known limitations.
- **[Architecture decision records](./docs/adr/README.md)** for why things are the way they are.

## Benchmarks

Mean time per call on an Intel i7-1165G7 laptop with Node 24. Full tables and method are in [docs/benchmarks.md](./docs/benchmarks.md).

| Operation                              | Size         |   Time |
| -------------------------------------- | ------------ | -----: |
| `computeWorld` + `computeSkinMatrices` | 100 bones    |  19 µs |
| `computeWorld` + `computeSkinMatrices` | 10,000 bones | 1.7 ms |
| `solveTwoBone`                         | one limb     |   3 µs |
| `solveFABRIK`, 10 iterations           | 20 bones     |  47 µs |
| State machine `update`, mid cross-fade | 60 bones     |  24 µs |
| `retarget.apply`                       | 60 bones     |  10 µs |

None of these allocate memory per call.

## Roadmap

Marrow is being built in milestones. Each one must pass lint and tests before the next one starts.

- [x] **M0: Scaffold.** Monorepo, npm workspaces, ESLint, Prettier, Vitest, CI, Changesets.
- [x] **M1: Maths and FK.** `vec3`, `quat`, `mat4`, `createSkeleton`, poses, `computeWorld`, `computeSkinMatrices`, and benchmarks for 100 and 10,000 bones.
- [x] **M2: Clips and glTF.** Clip sampling with step, linear and cubic-spline interpolation, the glTF loader, and the first playground.
- [x] **M3: IK.** Two-bone, CCD, FABRIK and look-at solvers with hinge, ball and twist constraints, tested with seeded property tests, and an IK mode in the playground.
- [x] **M4: Blending.** Pose blending, additive layers, masks, 1D blend trees, state machines with cross-fades, and blending demos in the playground.
- [x] **M5: Retargeting.** Moving clips between differently proportioned skeletons, plus automatic humanoid bone mapping, and a retargeting demo in the playground. Limitations are in [docs/retargeting.md](./docs/retargeting.md).
- [x] **M6: Adapters.** Three.js bridge (checked against `THREE.Skeleton` with golden tests) and React hooks, with the playground skinning on the GPU through them.
- [x] **M7: Release prep.** Docs for every package, an architecture overview, benchmark tables, [seed issues](./docs/seed-issues.md), and every package versioned `0.1.0` with Changesets (not yet published).

## Design principles

1. **No allocation in hot paths.** If a function runs every frame, it writes into an `out` parameter and returns it.
2. **Validate early, trust later.** Factories such as `createSkeleton` check their input and throw clear errors. Per-frame functions do not repeat those checks. IK solvers are the exception, because their options have no factory ([ADR 0009](./docs/adr/0009-ik-solvers.md)).
3. **Small, pure functions.** The core has no classes. Factories return plain objects, and each file holds one concept.
4. **Bones are sorted parent-first.** `parents[i] < i` for every bone, so one forward pass over the array solves FK.
5. **Write decisions down.** Design choices are recorded as ADRs in `docs/adr/`.

## Contributing

Marrow is at an early stage, and this is a good time to help shape it. [CONTRIBUTING.md](./CONTRIBUTING.md) covers setup, scripts, conventions and releases, and [docs/seed-issues.md](./docs/seed-issues.md) lists starter tasks with acceptance criteria. Issues and discussions about the API are very welcome.

To run everything from a fresh clone:

```sh
git clone git@github.com:aabdullah27182845/marrow.git
cd marrow
npm install
npm run lint && npm test
npm run dev -w @marrowjs/playground   # open the playground at http://localhost:5173
```

You need Node 20.19 or newer.

## License

[MIT](./LICENSE) © 2026 Abdullah
