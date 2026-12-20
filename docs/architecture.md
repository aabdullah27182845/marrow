# Architecture

This page explains how Marrow is put together: the packages and what depends on what, the data model, how a frame flows through the libraries, and the rules that keep per-frame code fast. Design decisions are recorded in more detail in the [ADRs](./adr/README.md).

## Packages

| Package           | Depends on                 | Purpose                                           |
| ----------------- | -------------------------- | ------------------------------------------------- |
| `@marrowjs/core`  | nothing                    | Maths, skeletons, poses, FK, skinning matrices    |
| `@marrowjs/ik`    | `core`                     | IK solvers and joint constraints                  |
| `@marrowjs/anim`  | nothing at runtime         | Clips, blending, state machines, retargeting      |
| `@marrowjs/gltf`  | `core`, `anim`             | glTF 2.0 loading into skeletons, clips and meshes |
| `@marrowjs/three` | `core`, peer `three`       | Bridges to `THREE.Skeleton` and `SkinnedMesh`     |
| `@marrowjs/react` | `core`, `ik`, peer `react` | Frame clock, skeleton and IK hooks, `RigProvider` |

- `core`, `ik`, `anim` and `gltf` have no third-party runtime dependencies. They may depend on each other ([ADR 0006](./adr/0006-internal-dependencies.md)). `anim` doesn't import `core` at runtime: it works on anything shaped like a skeleton or pose.
- `three` and `react` are thin adapters. Their frameworks are peer dependencies, so apps keep control of the versions.
- `apps/playground` uses every package and is the integration test you can look at.

Every package ships its `src/` folder as ES2022 modules with JSDoc types. There is no build step, and the public API is exactly what `src/index.js` exports.

## Data model

Marrow stores rig data as **structures of arrays**: one flat typed array per field, indexed by bone, instead of one object per bone.

| Thing          | Shape                                                                                               | Mutable     |
| -------------- | --------------------------------------------------------------------------------------------------- | ----------- |
| Skeleton       | `names`, `parents` (`Int16Array`), `bindTranslations`, `bindRotations`, `bindScales`, `inverseBind` | No (frozen) |
| Pose           | `translations` (`3n`), `rotations` (`4n`), `scales` (`3n`), all `Float32Array`                      | Yes         |
| World matrices | One `Float32Array(16n)`, column-major, bone `i` at offset `16i`                                     | Yes         |
| Clip           | Tracks of `times` and `values` typed arrays, each naming a bone and a channel                       | No          |

Two invariants make the rest simple:

1. **Bones are sorted parent-first** (`parents[i] < i`). Forward kinematics, retargeting and the state machine's full-pose writes are single forward loops with no recursion or sorting. `createSkeleton` enforces it, and the glTF loader and Three bridge reorder bones to satisfy it.
2. **Skeletons are immutable and poses are not.** Anything derived from a skeleton (inverse bind matrices, retargeting corrections, bone-name maps, IK scratch memory) can be computed once and cached, often in a `WeakMap` keyed by the skeleton.

Clips refer to bones **by name**, so one clip plays on every skeleton with matching names, and name resolution is cached per clip and skeleton.

## A frame

A typical frame reads top to bottom, with each stage writing into a pose in place:

```
 clock ──► sample clips ──► blend / state machine ──► retarget ──► IK ──► FK ──► skinning matrices ──► renderer
          (anim)            (anim)                     (anim)       (ik)    (core)  (core)               (three, or your own)
```

- Every stage is optional. A static pose plus IK is fine; so is a state machine with no IK.
- `sampleClip` and blend trees write only the channels they animate, so callers start from `resetToBind`. State machines and retargeters write every bone.
- With Three.js, the last three stages collapse into `syncToThree` or `bridge.applyPose`, and Three computes the matrices when it renders.
- In React, `useAnimationClock` drives the frame and the work runs in its subscriber, never in render.

## Performance rules

These are enforced by review and by tests, not just aspired to:

- **No allocation in per-frame code.** Every per-frame function writes into an `out` argument or into memory allocated by its factory. Each package with per-frame code has an allocation test that runs the hot path tens of thousands of times and checks V8's young generation didn't grow (`test-utils/gc.js`).
- **Fractions don't cross non-inlined calls as arguments.** V8 boxes a fractional number passed to or returned from a function it doesn't inline, which allocates. Internal helpers pass fractions through module-level `Float64Array`s and pass only integers, booleans and arrays as arguments. The public API takes fractions as the brief specifies; the boxing then happens in the caller, once per call.
- **Validate in factories, trust in loops.** `createSkeleton`, `createClip`, `createStateMachine`, `createRetargeter` and the adapters check their input and throw clear errors. Per-frame functions don't re-check, except the IK solvers, whose options have no factory ([ADR 0009](./adr/0009-ik-solvers.md)).
- **Typed arrays everywhere.** Pose and matrix data is `Float32Array`; scratch maths that needs precision is `Float64Array`.

[Benchmarks](./benchmarks.md) show the resulting timings.

## Testing

- **Vitest projects**, one per package and app ([ADR 0003](./adr/0003-vitest-projects.md)). `npm test` runs them all; coverage must stay at or above 90% for every published package.
- **Property tests with seeded randomness** for maths, FK and IK: random skeletons and poses, checked against invariants (unit quaternions, reached targets, constraint limits).
- **Golden tests** compare Marrow's FK with `THREE.Skeleton`, and the glTF loader with fixture files that pass the Khronos validator.
- **Allocation tests** as described above, which also run on Node 20 with coverage, where V8 inlines least.
- **A render-counter test** for the React hooks, using React's `Profiler`.

## Where to start reading

| To understand  | Read                                                                   |
| -------------- | ---------------------------------------------------------------------- |
| FK             | `packages/core/src/fk.js` and `mat4-at.js`                             |
| Clip sampling  | `packages/anim/src/sample-clip.js` and `interpolate.js`                |
| State machines | `packages/anim/src/state-machine.js`                                   |
| IK             | `packages/ik/src/two-bone.js`, then `chain.js` with `fabrik.js`        |
| Retargeting    | `packages/anim/src/retarget.js` and [retargeting.md](./retargeting.md) |
| The adapters   | `packages/three/src/bridge.js`, `packages/react/src/clock.js`          |
| A whole app    | `apps/playground/src/viewport.js` and `rig-view.js`                    |
