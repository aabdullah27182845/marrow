# Contributing to Marrow

Thanks for helping build Marrow. This guide covers setup, the everyday scripts, and the conventions every change must follow. By taking part you agree to the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Setup

You need **Node 20.19 or newer** and npm 10 or newer.

```sh
git clone git@github.com:aabdullah27182845/marrow.git
cd marrow
npm install
npm run lint && npm test
```

The repository is an npm workspaces monorepo. `npm install` at the root links every package under `packages/` and `apps/`, so `import '@marrowjs/core'` works anywhere in the repo.

## Scripts

| Command                                 | What it does                                    |
| --------------------------------------- | ----------------------------------------------- |
| `npm test`                              | Runs every test once with Vitest                |
| `npm run test:watch`                    | Runs Vitest in watch mode                       |
| `npm run coverage`                      | Runs the tests and writes a coverage report     |
| `npm run bench`                         | Runs the Vitest benchmarks (`*.bench.js` files) |
| `npm run lint`                          | Runs ESLint and checks Prettier formatting      |
| `npm run format`                        | Rewrites files with Prettier and ESLint `--fix` |
| `npm run changeset`                     | Records a change for the next release changelog |
| `npm run dev -w @marrowjs/playground`   | Starts the playground at http://localhost:5173  |
| `npm run build -w @marrowjs/playground` | Builds the playground as a static site          |
| `npm run fixtures -w @marrowjs/gltf`    | Regenerates the glTF test fixtures              |

## Layout

```
packages/
  core/   maths, skeletons, poses, forward kinematics
  ik/     inverse kinematics solvers and constraints
  anim/   clips, blending, state machines, retargeting
  gltf/   minimal glTF loader
  three/  Three.js adapter (three is a peer dependency)
  react/  React bindings (react is a peer dependency)
apps/
  playground/  Vite + React demo app
test-utils/    helpers shared by the tests of several packages
docs/
  brief.md  the original project brief: API contract and milestones
  adr/      architecture decision records
  ideas.md  ideas that are out of scope for the current milestone
```

Each package ships its `src/` folder directly. There is no build step. The public API is whatever `src/index.js` exports, and nothing else is public.

## Language rules

- **Plain JavaScript, ES2022 modules.** No TypeScript and no `.ts` or `.tsx` files. React files use `.jsx`.
- **JSDoc on every exported function**, with `@param` and `@returns`. A `// @ts-check` comment at the top of a file turns on editor type checking. It is allowed but never required.
- **Every exported function has at least one test.**
- `core`, `ik`, `anim` and `gltf` have **no third-party runtime dependencies**. They may depend on each other ([ADR 0006](./docs/adr/0006-internal-dependencies.md)).
- Do not add a dependency without a one-line reason in the pull request description. Prefer none.

## Conventions

Marrow follows glTF:

- Right-handed coordinates, **Y up**, **-Z forward**.
- Quaternions are `[x, y, z, w]`.
- Matrices are **column-major** `Float32Array(16)`.
- Units are metres and radians.
- Bones are sorted so that **`parents[i] < i`** for every bone, and the root's parent is `-1`. `createSkeleton` throws if this is violated.
- A bone's local transform is TRS: translation (3 numbers), rotation (4) and scale (3).

Naming and structure:

- Functions are `camelCase` verbs (`computeWorld`, `solveTwoBone`). Factories are named `createX`.
- Files are `kebab-case.js`, hold one concept, and should stay under about 250 lines.
- Math functions take `out` first and return it, in the style of gl-matrix: `quat.slerp(out, a, b, t)`.
- Prefer small pure functions. The core has no classes. Factories return plain objects.

## Performance rules

- **No allocation in hot paths.** Any function called every frame takes an `out` parameter and returns it. Do not create arrays, objects or closures inside per-frame code. Create scratch buffers once at module level or in a factory.
- **Pass fractions through buffers, not arguments.** V8 allocates a heap object for a fractional number passed to, or returned from, a call it does not inline. Internal helpers read and write fractions in module-level `Float64Array`s. Pass and return integers, booleans and arrays freely.
- **Test it.** Every package with per-frame code has an `*-alloc.test.js` that runs the hot path in a loop and checks `steadyStateAllocations` from [`test-utils/gc.js`](./test-utils/gc.js) reports nothing. Build all inputs before the loop: the test loop may run unoptimized, and then it allocates for every fraction it touches.
- Use **typed arrays** (`Float32Array`, `Int16Array`) for numeric data.
- Validate input when objects are created and throw an `Error` with a clear message. Do not validate inside per-frame functions.

## Code hygiene

- No `console.log` in library code. ESLint enforces this.
- No `TODO` without an issue reference, for example `// TODO(#42): support sparse accessors`.
- Work on one milestone at a time. Put ideas for later in [`docs/ideas.md`](./docs/ideas.md).
- If a requirement is ambiguous, choose the simplest reasonable option and record it as an ADR in [`docs/adr/`](./docs/adr/).

## Pull requests

- Use one branch per milestone or feature, with small commits and clear messages.
- No commit may leave `npm run lint` or `npm test` failing. CI runs lint, the tests with coverage and the playground build on Node 20, 22 and 24.
- Every pull request description lists what changed, how it was tested, and any ADRs added.
- If the change affects a published package, add a changeset with `npm run changeset`.

## Good first tasks

[docs/seed-issues.md](./docs/seed-issues.md) lists scoped tasks with acceptance criteria, labelled `good first issue` or `help wanted`. Comment on the matching GitHub issue before starting a `help wanted` task, so the design can be agreed first.

## Documentation

Each package has a short `README.md` (shown on npm) and a full page in [`docs/packages/`](./docs/packages/). When you change a public API, update both, plus the JSDoc. [docs/architecture.md](./docs/architecture.md) explains how the packages fit together.

## Releases

Marrow uses [Changesets](https://github.com/changesets/changesets). Versions are only changed by the release process, never by hand.

1. Every pull request that changes a published package adds a changeset: `npm run changeset`, pick the packages, choose patch, minor or major, and write one or two sentences for the changelog. Commit the generated file in `.changeset/`.
2. To prepare a release, a maintainer runs `npx changeset version` on `main`. It bumps the versions, updates internal dependency ranges (including the private playground's), writes each package's `CHANGELOG.md`, and deletes the used changesets. Then run `npm install` to refresh the lockfile, check `npm run lint && npm test`, and commit.
3. Before publishing, check what each package would ship with `npm pack --dry-run -w @marrowjs/core` (and so on): `src/`, `README.md`, `CHANGELOG.md`, `LICENSE` and `package.json`, nothing else.
4. Publishing is `npx changeset publish`, run by a maintainer with npm access. Nothing has been published yet; `0.1.0` is prepared and waiting.

The playground is private and ignored by Changesets.
