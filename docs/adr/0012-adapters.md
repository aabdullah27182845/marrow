# 0012: Three.js and React adapters

- **Status:** accepted
- **Date:** 2026-12-17

## Context

Sections 6.5 and 6.6 of the [brief](../brief.md) name `createThreeSkeletonBridge(skinnedMesh)` returning `{ skeleton, pose, applyPose(pose) }`, `syncToThree(coreSkeleton, pose, threeSkeleton)`, and the React hooks `useAnimationClock({ playing, speed })`, `useSkeleton(source)`, `useIK(options)` returning `{ targetRef, solve }`, and `<RigProvider skeleton>`. The brief requires that per-frame data never go through React state. It leaves open where the bridge's bind pose comes from, how Marrow bones match Three bones, what `useIK`'s options are, and how the clock exposes its values.

## Decision

**The bridge reads Three's bones as they are.** The bind pose comes from the bones' current local transforms, and the inverse bind matrices from `skeleton.boneInverses`. Loaders leave meshes in the bind pose, and reading local transforms means `applyPose(bridge.pose)` after creation changes nothing. Bones are reordered parent-first because Marrow requires it, and `bridge.bones[i]` gives the Three bone for Marrow bone `i`. A plain `Object3D` between two bones is an error rather than being folded into the child's bind transform, because `applyPose` would then write transforms into the wrong space.

**`syncToThree` matches by name.** It's meant for skeletons built separately (a Three rig and a Marrow skeleton from the same file, or one from `createThreeSkeleton`), so index order can't be assumed. The match is cached per pair of skeletons in a `WeakMap`, which keeps calls allocation-free without a factory.

**`createThreeSkeleton` was added.** It builds a `THREE.Skeleton` from a Marrow skeleton, keeping bone order, so mesh joint indices from `@marrowjs/gltf` work unchanged. Without it, Marrow users drawing with Three would each write the same bone-building code, and the playground needed it to move from CPU to GPU skinning.

**Only local transforms are written.** The adapters set `position`, `quaternion` and `scale`, and Three computes world and skinning matrices when it renders. Writing matrices directly would mean turning off `matrixAutoUpdate` on the user's bones, which breaks other code that moves them. The golden tests show both libraries reach the same matrices from the same local transforms.

**The clock is a mutable object, not state.** `useAnimationClock` returns the same object on every render, with `time` and `delta` updated in place and `subscribe(listener)` for frame work. Returning numbers would need a re-render per frame, and returning a ref would hide the subscription. `createAnimationClock` is exported as well, so the same clock can be stepped from react-three-fiber's `useFrame` or any other loop. Changing `playing` or `speed` updates the clock without restarting its frame loop.

**`useIK` wraps the four solvers.** `options.solver` picks one and the remaining options pass through, with bone names accepted wherever an index is. The skeleton and pose default to the nearest `RigProvider`. `solve` is stable across renders and reads the latest options through a ref, so frame loops can capture it once. Bone names are resolved once per options object.

**No JSX in package source.** Packages ship their `src` folder unbuilt, and Node and many bundlers can't import `.jsx` from a dependency without a transform. `RigProvider` uses `createElement` in a `.js` file. The playground still uses `.jsx`.

**Tests run React for real.** The React package's tests use `react-dom` in a `happy-dom` environment, with fake `requestAnimationFrame` timers and a `Profiler` to count commits. These are development dependencies only.

## Consequences

- A bridge created after the mesh has started animating takes that frame as its bind pose. The README says to create it first.
- Meshes with bones under non-bone objects need restructuring before they can be bridged.
- Frame work belongs in clock subscribers or other loops. Components that read `clock.time` during render see a stale value, by design.
