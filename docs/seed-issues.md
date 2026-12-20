# Seed issues

Starter tasks for new contributors, written so each can be copied into a GitHub issue as is. **Good first issue** tasks are small and touch one or two files. **Help wanted** tasks are larger or need a design decision; comment on the issue with your plan before starting.

Every task must keep `npm run lint` and `npm test` passing, follow [CONTRIBUTING.md](../CONTRIBUTING.md) (JSDoc and a test for every export, no allocation in per-frame code), and add a changeset when it changes a published package.

| #   | Title                                                   | Labels           | Package    |
| --- | ------------------------------------------------------- | ---------------- | ---------- |
| 1   | Add `vec3.distance` and `vec3.squaredLength`            | good first issue | core       |
| 2   | Add `quat.angle` for the angle between two rotations    | good first issue | core       |
| 3   | Benchmark `sampleClip` and `loadGLTF`                   | good first issue | anim, gltf |
| 4   | Add an async `fetchGLTF(url)` helper                    | good first issue | gltf       |
| 5   | Playground: drop a `.glb` file onto the viewport        | good first issue | playground |
| 6   | Playground: Space to play and pause, arrow keys to step | good first issue | playground |
| 7   | Playground: list the loaded asset's bones               | good first issue | playground |
| 8   | Add a `useClip` hook to `@marrowjs/react`               | good first issue | react      |
| 9   | Type-check the JSDoc in CI                              | help wanted      | tooling    |
| 10  | Cache the last keyframe per track when sampling         | help wanted      | anim       |
| 11  | 2D blend trees                                          | help wanted      | anim       |
| 12  | Sync markers for blend trees                            | help wanted      | anim       |
| 13  | Make a CCD sweep linear in chain length                 | help wanted      | ik         |
| 14  | Match bind stances before retargeting                   | help wanted      | anim       |
| 15  | Keep feet planted after retargeting                     | help wanted      | anim, ik   |
| 16  | Support sparse accessors in the glTF loader             | help wanted      | gltf       |
| 17  | Optionally fold the armature node into root bones       | help wanted      | gltf       |
| 18  | Faster `syncToThree`                                    | help wanted      | three      |
| 19  | A raw WebGL2 example without Three.js                   | help wanted      | examples   |

---

## 1. Add `vec3.distance` and `vec3.squaredLength`

**Labels:** good first issue · **Package:** `@marrowjs/core`

Code that measures how far a foot is from its target currently writes `Math.hypot(a[0] - b[0], ...)` by hand.

**Scope:** add `distance(a, b)` and `squaredLength(a)` to `packages/core/src/vec3.js`, in the style of `length(a)`.

**Acceptance criteria**

- Both functions have JSDoc with `@param` and `@returns`, and are exported through the `vec3` namespace.
- Tests in `packages/core/test/vec3.test.js` cover a known value, a zero vector and arguments that alias each other.
- The `vec3` rows in `packages/core/README.md` and `docs/packages/core.md` list the new functions.

## 2. Add `quat.angle` for the angle between two rotations

**Labels:** good first issue · **Package:** `@marrowjs/core`

IK tests and retargeting tests compare rotations by hand. A helper would make them clearer and is useful to users checking how far a bone turned.

**Scope:** add `angle(a, b)` to `packages/core/src/quat.js`, returning the smallest angle in radians (`[0, π]`) between two unit quaternions, treating `q` and `-q` as the same rotation.

**Acceptance criteria**

- `angle(q, q)` is 0, `angle(q, -q)` is 0, and a 90° rotation about any axis against the identity gives `π / 2` within 1e-6.
- Inputs that are slightly denormalised don't produce `NaN` (clamp before `acos`).
- Documented in the `quat` row of the core README and docs page.

## 3. Benchmark `sampleClip` and `loadGLTF`

**Labels:** good first issue · **Packages:** `@marrowjs/anim`, `@marrowjs/gltf`

[docs/benchmarks.md](./benchmarks.md) has no figure for sampling a single clip or for loading a file.

**Scope:** add `packages/anim/test/sample.bench.js` (a 60-bone clip with linear and cubic tracks) and `packages/gltf/test/load.bench.js` (loading `test/fixtures/tentacle.glb`).

**Acceptance criteria**

- `npm run bench` runs both files.
- `docs/benchmarks.md` gains rows for them, measured as the faster of two runs, with your machine noted if it differs.

## 4. Add an async `fetchGLTF(url)` helper

**Labels:** good first issue · **Package:** `@marrowjs/gltf`

`loadGLTF` never fetches, so `.gltf` files with external `.bin` buffers need the caller to fetch each buffer and pass `{ json, buffers }`.

**Scope:** add `fetchGLTF(url, { fetch = globalThis.fetch } = {})`. It fetches the file, detects `.glb` by its magic bytes, fetches every external buffer URI relative to `url`, and returns `loadGLTF(...)`'s result.

**Acceptance criteria**

- Tests use an injected `fetch` stub (no network) to load the tentacle fixture as `.glb`, as embedded `.gltf`, and as `.gltf` with a separate `.bin`.
- A failed request rejects with an error naming the URL and HTTP status.
- `loadGLTF` stays synchronous and unchanged. The docs page's "Input" section mentions the helper.

## 5. Playground: drop a `.glb` file onto the viewport

**Labels:** good first issue · **Package:** `apps/playground`

Opening a file today goes through the side panel's file picker.

**Scope:** in clip mode, accept a dropped `.glb` or `.gltf` file anywhere on the canvas, reusing the panel's loading code in `src/ClipPanel.jsx`.

**Acceptance criteria**

- Dragging a file over the viewport shows a visible drop hint; dropping loads it exactly as the picker does, including error messages.
- Dropping anything else shows the panel's existing error line (`<file name>: <reason>`) instead of failing silently.
- Dropping in another mode switches to clip mode first.

## 6. Playground: Space to play and pause, arrow keys to step

**Labels:** good first issue · **Package:** `apps/playground`

**Scope:** in clip mode, Space toggles play and pause, and the left and right arrow keys step one thirtieth of a second while paused.

**Acceptance criteria**

- Keys are ignored while focus is in an input or select, so typing and slider keys still work.
- The time readout and scrub bar follow the stepped time.
- The shortcuts are listed in `apps/playground/README.md`.

## 7. Playground: list the loaded asset's bones

**Labels:** good first issue · **Package:** `apps/playground`

**Scope:** a collapsible "Bones" section in the clip panel showing the skeleton as an indented tree (bone names, nested by parent). Hovering a name highlights that joint in the viewport's bone overlay.

**Acceptance criteria**

- Works for the tentacle and for any loaded file; a file without a skin shows "No skeleton".
- Highlighting changes only the overlay colour of one joint and allocates nothing per frame.

## 8. Add a `useClip` hook to `@marrowjs/react`

**Labels:** good first issue · **Package:** `@marrowjs/react`

Playing one clip on the provider's pose takes a `useEffect` with a clock subscription, written the same way every time.

**Scope:** `useClip(clip, { clock, loop = true })` samples `clip` into the `RigProvider`'s pose on every step of `clock` (from `useAnimationClock`), starting from the bind pose.

**Acceptance criteria**

- Uses the clock's subscription, not state. A render-counter test (see `packages/react/test/clock.test.js`) shows one commit over 60 frames.
- Changing `clip` switches without re-subscribing more than once.
- Documented in the package README and `docs/packages/react.md`.

## 9. Type-check the JSDoc in CI

**Labels:** help wanted · **Package:** tooling

Marrow is plain JavaScript with JSDoc types and `// @ts-check` in many files, but nothing checks the types as a whole.

**Scope:** add a `typecheck` script running `tsc --noEmit` with `allowJs` and `checkJs` over `packages/*/src`, fix or annotate what it reports, and run it in CI. TypeScript is a development dependency only; no `.ts` files, per the brief.

**Acceptance criteria**

- `npm run typecheck` passes and runs in `.github/workflows/ci.yml`.
- No runtime code changes except fixes to real bugs the checker finds, each mentioned in the pull request.
- A short ADR records the compiler options chosen.

## 10. Cache the last keyframe per track when sampling

**Labels:** help wanted · **Package:** `@marrowjs/anim`

`sampleClip` binary-searches every track's keyframes on every call. For a clip playing forward, the right keyframe is almost always the same as or next to last frame's.

**Scope:** an optional player-state object (for example `createClipPlayer(clip)`) that remembers each track's last keyframe index and starts searching there. State machine states would each own one. `sampleClip`'s signature and results must not change.

**Acceptance criteria**

- Identical output to `sampleClip` for forward, backward, looping and seeking playback (property test with seeded random times).
- A benchmark shows the speed-up on a 60-bone, 200-keyframe clip.
- Allocation-free, with an allocation test. An ADR covers the API.

## 11. 2D blend trees

**Labels:** help wanted · **Package:** `@marrowjs/anim`

Locomotion usually blends on direction and speed together. `createBlendTree1D` covers one parameter.

**Scope:** `createBlendTree2D({ clips, positions, sync })` with clips placed at 2D points and a documented weighting scheme (for example, gradient band interpolation or barycentric weights over a triangulation). It should plug into state machine states the way 1D trees do.

**Acceptance criteria**

- At each clip's position that clip plays alone; weights are continuous and sum to 1 everywhere.
- Works with `sync: true` like the 1D tree.
- Allocation-free `evaluate`, with tests and an allocation test. An ADR explains the weighting choice.

## 12. Sync markers for blend trees

**Labels:** help wanted · **Package:** `@marrowjs/anim`

Synced trees align clips by phase, which assumes every clip starts on the same foot. Named markers (for example `leftFootDown`) would align clips that don't.

**Scope:** optional markers on clips (`createClip({ markers: [{ name, time }] })`) and a sync mode that maps time between clips piecewise-linearly through matching markers.

**Acceptance criteria**

- Two clips whose cycles start half a cycle apart stay foot-aligned when blended with markers, and drift without them (a test measures it).
- Clips without markers behave exactly as today.
- An ADR describes the mapping and what happens when marker sets differ.

## 13. Make a CCD sweep linear in chain length

**Labels:** help wanted · **Package:** `@marrowjs/ik`

Each CCD step updates the world transforms of every joint after it, so a sweep costs time proportional to the chain length squared: 8 µs on 3 bones but 235 µs on 20 ([benchmarks](./benchmarks.md)).

**Scope:** update later joints lazily, only when the sweep needs them, in `packages/ik/src/ccd.js` and `chain.js`.

**Acceptance criteria**

- Results match the current solver within 1e-6 on the existing seeded property tests.
- The 20-bone CCD benchmark improves by at least 3×.
- Still allocation-free.

## 14. Match bind stances before retargeting

**Labels:** help wanted · **Package:** `@marrowjs/anim`

Retargeting assumes both rigs share a bind stance ([retargeting.md](./retargeting.md)). A T-pose source on an A-pose target keeps the arms about 45° apart.

**Scope:** a helper that rotates one skeleton's bind pose so its limbs point the same way as another's (for example, `matchStance(target, source, boneMap)` returning a new skeleton or correction rotations the retargeter accepts).

**Acceptance criteria**

- A test retargets from a T-pose humanoid onto an A-pose humanoid and gets matching world limb directions within 1e-4.
- The retargeter's behaviour without the helper is unchanged.
- `docs/retargeting.md` moves the stance limitation into a "Solved by" note.

## 15. Keep feet planted after retargeting

**Labels:** help wanted · **Packages:** `@marrowjs/anim`, `@marrowjs/ik`

A retargeted character with different leg proportions slides or sinks its feet.

**Scope:** a documented recipe or helper that detects foot contacts in the source (foot height and speed below thresholds) and runs `solveTwoBone` on the target's legs to put the feet at scaled contact positions.

**Acceptance criteria**

- In the playground's retarget mode, a toggle shows the difference; feet stay within 1 cm of the floor during contact.
- Allocation-free per frame.
- Documented in `docs/retargeting.md`.

## 16. Support sparse accessors in the glTF loader

**Labels:** help wanted · **Package:** `@marrowjs/gltf`

Sparse accessors are rare in skinned assets but valid glTF. The loader currently throws on them.

**Scope:** apply sparse substitutions in `packages/gltf/src/accessors.js`, for accessors with and without a `bufferView`.

**Acceptance criteria**

- A generated fixture with a sparse animation output accessor loads and samples correctly.
- The sparse-accessor case in `packages/gltf/test/edge-cases.test.js`, which expects an error today, becomes a passing load test.
- ADR 0007's list of unsupported features is updated.

## 17. Optionally fold the armature node into root bones

**Labels:** help wanted · **Package:** `@marrowjs/gltf`

Transforms on nodes above the root joint, such as Blender's "Armature" object, are ignored, so a scaled armature loads at the wrong size ([ADR 0007](./adr/0007-gltf-loader-scope.md)).

**Scope:** an option `loadGLTF(input, { foldAncestors: true })` that bakes ancestor transforms into root bones' bind poses and into root translation tracks of clips.

**Acceptance criteria**

- A fixture with a 0.01-scaled, 90°-rotated armature skins to the same world positions as with the option off plus the ancestor matrix applied.
- Default behaviour unchanged.

## 18. Faster `syncToThree`

**Labels:** help wanted · **Package:** `@marrowjs/three`

`syncToThree` takes about 11 µs for 100 bones, most of it in Three's setters, which update Euler angles on every quaternion change.

**Scope:** find a faster path that stays on Three's public API, for example writing local matrices directly with `matrixAutoUpdate` turned off as an opt-in mode. Measure before and after.

**Acceptance criteria**

- The golden tests pass in every mode.
- The default mode keeps today's behaviour; any opt-in mode documents what it changes about the bones.
- `packages/three/test/three.bench.js` shows the improvement, and `docs/benchmarks.md` is updated.

## 19. A raw WebGL2 example without Three.js

**Labels:** help wanted · **Package:** new `examples/` folder

Marrow claims to work with any renderer, but every demo uses Three.js.

**Scope:** `examples/webgl2/`, a single-page example that loads the tentacle with `@marrowjs/gltf`, plays a clip, and skins it in a WebGL2 vertex shader using `computeSkinMatrices` uploaded as a uniform array or texture. No dependencies beyond Marrow; served with Vite.

**Acceptance criteria**

- `npm run dev -w examples-webgl2` (or a documented equivalent) shows the animated tentacle.
- Under 200 lines of JavaScript plus shaders, with comments where WebGL setup is non-obvious.
- Linked from the main README.
