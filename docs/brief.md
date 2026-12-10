# Marrow project brief

> This is the original build brief, renamed from the working title "Rigkit". Where an ADR in [`adr/`](./adr/) disagrees with it, the ADR wins.

You are building **Marrow**, an open source JavaScript library for skeletal rigging and animation. Read this whole file before writing code. Work milestone by milestone. Stop after each milestone and report.

## 1. Mission

A framework-agnostic animation core: forward kinematics, inverse kinematics, clip sampling, blending, state machines, retargeting. Plus a Three.js adapter, React bindings and a React playground app. Not a renderer. Not an authoring tool.

## 2. Hard rules

1. **Plain JavaScript (ES2022, ES modules). No TypeScript.** No `.ts` or `.tsx` files, no `tsc` build step. Use **JSDoc** to document types on every exported function. React files use `.jsx`.
2. `packages/core`, `packages/ik`, `packages/anim`, `packages/gltf` have **zero runtime dependencies**. `three` and `react` are only `peerDependencies` in their adapter packages.
3. **No allocation in hot paths.** Any function called per frame takes an `out` parameter and returns it. Do not create arrays, objects or closures inside per-frame code. Create scratch buffers once at module level or in a creator function.
4. **Typed arrays** (`Float32Array`, `Int16Array`) for all numeric data.
5. Every exported function has: JSDoc with `@param` and `@returns`, and at least one test.
6. No `console.log` in library code. No `TODO` without an issue reference.
7. Do not add dependencies without a one-line justification in the PR description. Prefer none.
8. Keep files small and focused (aim under 250 lines). One concept per file.
9. Do not implement anything outside the current milestone. Put ideas in `docs/ideas.md`.
10. If a requirement is ambiguous, make the simplest reasonable choice, write it as an ADR in `docs/adr/`, and continue. Do not stop to ask unless you are blocked.

## 3. Conventions (follow glTF)

- Right-handed coordinate system, **Y up**, **-Z forward**.
- Quaternions are `[x, y, z, w]`.
- Matrices are **column-major** `Float32Array(16)`.
- Units are metres and radians.
- Skeleton bones are sorted so **`parents[i] < i`** always (root has parent `-1`). Validate this in `createSkeleton` and throw a clear error if violated.
- Per-bone local transform is TRS: translation (3), rotation (4), scale (3).
- Naming: functions are `camelCase` verbs (`computeWorld`, `solveTwoBone`). Factories are `createX`. Files are `kebab-case.js`.
- Public API is exported from each package's `src/index.js`. Nothing else is public.

## 4. Repository layout

```
marrow/
  package.json            # private, workspaces: ["packages/*", "apps/*"]
  .eslintrc.cjs (or eslint.config.js)
  .prettierrc
  vitest.workspace.js
  LICENSE                 # MIT
  README.md
  CONTRIBUTING.md
  CODE_OF_CONDUCT.md
  .changeset/
  .github/workflows/ci.yml
  docs/
    adr/
    ideas.md
  packages/
    core/  { package.json, src/, test/, README.md }
    ik/
    anim/
    gltf/
    three/
    react/
  apps/
    playground/  # Vite + React (jsx)
```

Each package: `"type": "module"`, `"exports": "./src/index.js"` (no build step; ship source), `"sideEffects": false`, `"files": ["src"]`.

## 5. Tooling

- Node 20+, npm workspaces.
- Vitest for tests and benchmarks (`npm test`, `npm run bench`).
- ESLint (recommended rules + `no-unused-vars`, `prefer-const`) and Prettier. `npm run lint` must pass.
- CI (`.github/workflows/ci.yml`): install, lint, test on Node 20 and 22.
- Changesets for versioning (configure only, do not publish).
- Optional: a `// @ts-check` comment at the top of a file enables editor type checking from JSDoc. Allowed, never required. Do not add TypeScript as a dependency.

## 6. API specification

These signatures are the contract. You may add helpers. Do not rename or change these without an ADR.

### 6.1 `@marrow/core`

```js
// Math (all operate on Float32Array or number[] and return `out`)
vec3: (create, set, copy, add, sub, scale, dot, cross, length, normalize, lerp);
quat: (create,
  set,
  copy,
  multiply,
  invert,
  normalize,
  slerp,
  fromAxisAngle,
  fromEuler,
  toAxisAngle,
  rotateVec3,
  fromUnitVectors);
mat4: (create, identity, multiply, invert, compose(out, t, q, s), decompose);

/**
 * @param {{
 *   names: string[],
 *   parents: ArrayLike<number>,
 *   bindTranslations: ArrayLike<number>,  // length 3n
 *   bindRotations: ArrayLike<number>,     // length 4n
 *   bindScales?: ArrayLike<number>        // length 3n, default ones
 * }} data
 * @returns {Skeleton}
 */
createSkeleton(data);

// Skeleton: { boneCount, names, parents: Int16Array, bindTranslations,
//   bindRotations, bindScales, inverseBind: Float32Array(16n), indexOf(name) }

createPose(skeleton); // { translations, rotations, scales } copies of bind
copyPose(src, dst);
resetToBind(skeleton, pose);

/** Forward kinematics. out is Float32Array(16 * boneCount). Returns out. */
computeWorld(skeleton, pose, out);

/** world * inverseBind per bone, ready for skinning. */
computeSkinMatrices(skeleton, worldMatrices, out);
```

### 6.2 `@marrow/ik`

All solvers modify `pose` in place and return `true` if the target was reached within tolerance, else `false`.

```js
/**
 * Analytic two-bone IK (root -> mid -> tip) with optional pole vector.
 * Target and pole are world-space [x,y,z].
 * weight in [0,1] blends between the incoming pose and the solved pose.
 */
solveTwoBone(skeleton, pose, { root, mid, tip, target, pole, weight = 1 }, scratch?)

solveCCD(skeleton, pose, { chain: number[], target, iterations = 10, tolerance = 1e-3,
                           constraints, weight = 1 }, scratch?)

solveFABRIK(skeleton, pose, { chain: number[], target, iterations = 10,
                              tolerance = 1e-3, constraints, weight = 1 }, scratch?)

solveLookAt(skeleton, pose, { bone, target, forward = [0,0,1], up = [0,1,0],
                              maxAngle = Math.PI, weight = 1 })

// Constraints, one per bone index in the chain
hingeConstraint({ axis, min, max })
ballConstraint({ maxAngle })
twistConstraint({ axis, min, max })
```

Notes:

- Solvers compute world transforms internally from the pose, solve in world space, then write back local rotations. Preserve bone lengths exactly (within float error).
- `scratch` is an optional pre-allocated buffer object from `createIKScratch(skeleton)` to avoid allocation.

### 6.3 `@marrow/anim`

```js
/**
 * Track: { bone: number|string, path: 'translation'|'rotation'|'scale',
 *          times: Float32Array, values: Float32Array,
 *          interpolation: 'step'|'linear'|'cubic' }
 */
createClip({ name, tracks }); // computes duration from max times
sampleClip(clip, skeleton, time, pose, ({ loop = true } = {}));

blendPoses(a, b, t, out); // lerp translation/scale, slerp rotation
addPoses(base, additive, weight, out); // additive blending
applyMask(pose, bind, mask); // mask: Float32Array(boneCount) weights

createBlendTree1D({ clips, thresholds }); // .evaluate(param, time, skeleton, out)
createStateMachine({ states, transitions, defaultState });
// .update(dt, params, skeleton, out)
// transitions: { from, to, condition(params), duration }
// supports cross-fade between states

/**
 * Retarget a pose from src skeleton to dst skeleton.
 * boneMap: { [srcBoneName]: dstBoneName }
 * Handles differing rest rotations and scales translation by limb-length ratio.
 */
createRetargeter(srcSkeleton, dstSkeleton, boneMap); // .apply(srcPose, dstPose)
autoBoneMap(srcSkeleton, dstSkeleton); // best-effort by common humanoid names
```

### 6.4 `@marrow/gltf`

```js
loadGLTF(arrayBufferOrJsonWithBuffers) -> { skeletons, clips, meshes? }
// Reads skins, joints, inverse bind matrices, and animation channels.
```

Use a minimal built-in parser for the needed subset (no `three` import). Support `.glb` and `.gltf` with embedded buffers or data URIs.

### 6.5 `@marrow/three`

```js
createThreeSkeletonBridge(skinnedMesh) -> { skeleton, pose, applyPose(pose) }
syncToThree(coreSkeleton, pose, threeSkeleton)
```

### 6.6 `@marrow/react`

```jsx
useAnimationClock({ playing, speed })      // returns { time, delta } via ref/subscription, not state per frame
useSkeleton(source)                        // memoised
useIK(options)                             // returns { targetRef, solve }
<RigProvider skeleton={...}> ... </RigProvider>
```

Per-frame data must not go through React state. Use refs and `requestAnimationFrame` (or r3f `useFrame` if available).

## 7. Milestones and acceptance criteria

Work in order. Do not start a milestone until the previous one passes its checks. After each: run `npm run lint && npm test`, commit, and write a short summary.

### M0: Scaffold

- Monorepo, workspaces, lint, format, Vitest, CI, Changesets config, MIT licence.
- README with pitch and "work in progress" status. CONTRIBUTING.md with setup, scripts, conventions from section 3.
- **Done when:** `npm install && npm run lint && npm test` pass on a clean clone (tests can be one smoke test per package).

### M1: Maths + FK (`core`)

- Implement everything in 6.1.
- Tests: hand-computed values for each math function; FK of a 3-bone chain with known rotations; rejects unsorted parents; `computeWorld` matches `mat4.compose` chain done manually.
- Bench: FK for 100 and 10,000 bones.
- **Done when:** all tests pass, coverage of `core` >= 90%, bench runs, no allocation inside `computeWorld` (verified by test or code review note).

### M2: Clips + glTF (`anim`, `gltf`)

- Implement `createClip`, `sampleClip` with step/linear/cubic interpolation (glTF cubic spline semantics), `loadGLTF`.
- Include a small CC0/own-made test glTF in `packages/gltf/test/fixtures` (generate it procedurally in a script if no asset is available).
- Playground: scaffold Vite + React app, load a glTF, render with Three.js, play the clip.
- **Done when:** sampled values at keyframe times equal the keyframe values exactly; interpolation tests pass; the playground shows an animated skeleton or mesh.

### M3: IK (`ik`)

- Implement solvers and constraints from 6.2.
- Property tests (use seeded random): for reachable targets, tip within `tolerance`; bone lengths unchanged within 1e-4; unreachable targets fully extend the chain toward the target; `weight = 0` leaves the pose unchanged; constraints are never violated in the output.
- Playground: draggable target gizmo, solver dropdown, constraint toggles.
- Bench: each solver on a 3-bone and a 20-bone chain.
- **Done when:** all property tests pass over 200 random cases each; the playground demonstrates all solvers.

### M4: Blending (`anim`)

- Implement `blendPoses`, `addPoses`, `applyMask`, blend tree 1D, state machine with cross-fades.
- Tests: `blendPoses` at t=0 and t=1 equals inputs; slerp takes the shortest path; state machine transitions at the right time with correct cross-fade weights.
- Playground: two-clip blend slider, a walk/run blend tree, a small state machine demo.
- **Done when:** tests pass, demo works.

### M5: Retargeting (`anim`)

- Implement `createRetargeter` and `autoBoneMap`.
- Tests: retargeting a pose onto an identical skeleton returns the same pose; onto a skeleton scaled 2x scales root translation by 2 and keeps rotations; different rest rotations still produce matching world-space limb directions.
- Playground: play one character's clip on a second differently proportioned character.
- **Done when:** tests pass; document known limitations in `docs/retargeting.md`.

### M6: Adapters (`three`, `react`)

- Implement 6.5 and 6.6, refactor the playground to use them.
- Tests for the Three adapter compare our world matrices against `THREE.Skeleton` for the same pose (golden test, tolerance 1e-5). Add `three` as a devDependency for tests only.
- **Done when:** golden tests pass; React hooks do not cause per-frame re-renders (verify with a render counter test).

### M7: Release prep

- Docs: README quick start (10 lines), one docs page per package, architecture overview, benchmark results table.
- Seed at least 15 GitHub issues in `docs/seed-issues.md` labelled `good first issue`, `help wanted`, with clear scope and acceptance criteria.
- Changesets configured, versions set to `0.1.0`, **do not publish**.
- **Done when:** a new contributor could follow the README and CONTRIBUTING from scratch and get the playground running.

## 8. Code style examples

```js
/**
 * Spherical linear interpolation between two unit quaternions.
 * @param {Float32Array|number[]} out
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 * @param {number} t
 * @returns {Float32Array|number[]} out
 */
export function slerp(out, a, b, t) {
  // ...
  return out;
}
```

- Argument order for math functions: `out` first, then inputs (gl-matrix style).
- Throw `Error` with a clear message on invalid input at creation time (for example, `createSkeleton`). Do not validate inside per-frame functions.
- Prefer small pure functions. Avoid classes in the core. Factories returning plain objects are fine.

## 9. Pull request / commit expectations

- One milestone per branch, small commits with clear messages.
- Every PR description lists: what changed, how it was tested, any ADRs added.
- No commit may leave `npm run lint` or `npm test` failing.

## 10. Reporting

At the end of each milestone, reply with:

1. What you built (3 to 5 bullets).
2. Test and bench results (pass counts, key timings).
3. Decisions made (link ADRs).
4. Anything that deviates from this brief and why.
5. The next milestone you will start.

Then wait for confirmation before starting the next milestone.

## 11. Definition of done (v0.1)

All milestones M0 to M7 complete, CI green, playground deployable as a static site (`npm run build` in `apps/playground`), docs and seed issues written, all packages versioned `0.1.0` and ready to publish.
