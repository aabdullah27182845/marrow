# 0002: Pin tooling to versions that still support Node 20

- **Status:** accepted
- **Date:** 2026-12-10

## Context

The brief requires Node 20+ and CI on Node 20 and 22. The latest majors of two tools have dropped Node 20:

- Vitest 5 requires Node `^22.12.0 || ^24 || >=26`.
- `@changesets/cli` 3 requires Node `^22.11 || ^24 || >=26`.

ESLint 10 and Vite 7 both need at least Node 20.19.

Separately, npm (10.9) crashes with `Cannot read properties of null (reading 'edgesOut')` when resolving Vitest 4. Vite 8 has an optional peer, `@vitejs/devtools`, whose peer chain asks for `vitest@*`, which resolves to Vitest 5 and conflicts with Vitest 4.

## Decision

- Use **Vitest 4** (with `@vitest/coverage-v8` 4) and **`@changesets/cli` 2**.
- Add **Vite 7** as a root dev dependency, and force every Vite in the tree to that version with `"overrides": { "vite": "$vite" }` in the root `package.json`.
- Set the root `engines.node` to `>=20.19.0`.

## Consequences

- `npm install` and `npm ci` work on a clean clone with Node 20.19+ and 22.
- The playground will be built with Vite 7.
- When Node 20 support is dropped (it reached end of life in April 2026), this ADR can be superseded and the tools upgraded to their current majors.
