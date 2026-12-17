# Marrow

**The skeleton inside your animation stack.**

Marrow is an open source JavaScript library for skeletal rigging and animation. It covers forward kinematics, inverse kinematics, clip sampling, blending, state machines and retargeting. It does not depend on any framework, and it comes with thin adapters for Three.js and React.

Marrow is not a renderer and not an authoring tool. It takes a skeleton and some animation data, and gives you back poses and skinning matrices. You draw them with whatever you like.

> **Status: work in progress.** Nothing has been published to npm yet. The API below is the planned design, and it may change before `v0.1.0`. See the [roadmap](#roadmap).

---

## Why Marrow

- **Framework-agnostic core.** The maths, IK, animation and glTF packages have **no third-party runtime dependencies**. Three.js and React are only used by their own adapter packages.
- **Built for the frame loop.** Per-frame functions take an `out` argument and allocate nothing, so the garbage collector stays out of your way.
- **Typed arrays all the way down.** Poses, matrices and keyframes are stored in `Float32Array` and `Int16Array`.
- **glTF conventions.** Y is up, -Z is forward, quaternions are `[x, y, z, w]`, matrices are column-major, and units are metres and radians. Assets from Blender, Mixamo and most other tools work without conversion.
- **Plain JavaScript.** It is written in ES2022 modules with JSDoc types and ships as source with no build step. Your editor still gets full type hints.

## Packages

| Package         | What it does                                                              |
| --------------- | ------------------------------------------------------------------------- |
| `@marrow/core`  | vec3, quat and mat4 maths, skeletons, poses, forward kinematics, skinning |
| `@marrow/ik`    | Two-bone, CCD, FABRIK and look-at solvers, plus joint constraints         |
| `@marrow/anim`  | Clips, sampling, blending, blend trees, state machines, retargeting       |
| `@marrow/gltf`  | A small `.gltf` / `.glb` parser for skins and animations                  |
| `@marrow/three` | Connects Marrow skeletons and poses to `THREE.Skeleton` and `SkinnedMesh` |
| `@marrow/react` | Hooks and providers that keep per-frame data out of React state           |

There is also `apps/playground`, a Vite and React app for trying every feature in the browser.

## A taste of the API

Everything in this example works today.

```js
import { createSkeleton, createPose, computeWorld, computeSkinMatrices } from '@marrow/core';
import { loadGLTF } from '@marrow/gltf';
import { sampleClip } from '@marrow/anim';
import { solveTwoBone } from '@marrow/ik';

const { skeletons, clips } = loadGLTF(await (await fetch('hero.glb')).arrayBuffer());
const skeleton = skeletons[0];
const pose = createPose(skeleton);

// Allocate once, reuse every frame.
const world = new Float32Array(16 * skeleton.boneCount);
const skin = new Float32Array(16 * skeleton.boneCount);

const arm = {
  root: skeleton.indexOf('UpperArm.L'),
  mid: skeleton.indexOf('LowerArm.L'),
  tip: skeleton.indexOf('Hand.L'),
  target: [0.4, 1.2, 0.3],
  pole: [0, 1, -1],
};

function frame(time) {
  sampleClip(clips[0], skeleton, time, pose);
  solveTwoBone(skeleton, pose, arm);
  computeWorld(skeleton, pose, world);
  computeSkinMatrices(skeleton, world, skin);
  // Upload `skin` to your renderer.
}
```

## Roadmap

Marrow is being built in milestones. Each one must pass lint and tests before the next one starts.

- [x] **M0: Scaffold.** Monorepo, npm workspaces, ESLint, Prettier, Vitest, CI on Node 20 and 22, Changesets.
- [x] **M1: Maths and FK.** `vec3`, `quat`, `mat4`, `createSkeleton`, poses, `computeWorld`, `computeSkinMatrices`, and benchmarks for 100 and 10,000 bones.
- [x] **M2: Clips and glTF.** Clip sampling with step, linear and cubic-spline interpolation, the glTF loader, and the first playground.
- [x] **M3: IK.** Two-bone, CCD, FABRIK and look-at solvers with hinge, ball and twist constraints, tested with seeded property tests, and an IK mode in the playground.
- [x] **M4: Blending.** Pose blending, additive layers, masks, 1D blend trees, state machines with cross-fades, and blending demos in the playground.
- [x] **M5: Retargeting.** Moving clips between differently proportioned skeletons, plus automatic humanoid bone mapping, and a retargeting demo in the playground. Limitations are in [docs/retargeting.md](./docs/retargeting.md).
- [x] **M6: Adapters.** Three.js bridge (checked against `THREE.Skeleton` with golden tests) and React hooks, with the playground skinning on the GPU through them.
- [ ] **M7: Release prep.** Docs, benchmark tables, seeded good-first issues, and `v0.1.0`.

## Design principles

1. **No allocation in hot paths.** If a function runs every frame, it writes into an `out` parameter and returns it.
2. **Validate early, trust later.** Factories such as `createSkeleton` check their input and throw clear errors. Per-frame functions do not repeat those checks. IK solvers are the exception, because their options have no factory ([ADR 0009](./docs/adr/0009-ik-solvers.md)).
3. **Small, pure functions.** The core has no classes. Factories return plain objects, and each file holds one concept.
4. **Bones are sorted parent-first.** `parents[i] < i` for every bone, so one forward pass over the array solves FK.
5. **Write decisions down.** Design choices are recorded as ADRs in `docs/adr/`.

## Contributing

Marrow is at an early stage, and this is a good time to help shape it. [CONTRIBUTING.md](./CONTRIBUTING.md) covers setup, scripts and conventions, and design decisions live in [`docs/adr/`](./docs/adr/). Issues and discussions about the API are very welcome.

```sh
git clone git@github.com:aabdullah27182845/marrow.git
cd marrow
npm install
npm run lint && npm test
npm run dev -w @marrow/playground   # open the playground at http://localhost:5173
```

You need Node 20.19 or newer.

## License

[MIT](./LICENSE) © 2026 Abdullah
