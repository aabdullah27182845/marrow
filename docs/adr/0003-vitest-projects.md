# 0003: Use Vitest `projects` instead of `vitest.workspace.js`

- **Status:** accepted
- **Date:** 2026-12-10

## Context

The brief lists a `vitest.workspace.js` file at the repository root. Vitest deprecated workspace files in 3.2 and removed them in Vitest 4, which this repository uses (see [ADR 0002](./0002-node-20-tooling.md)).

## Decision

The root `vitest.config.js` sets `test.projects: ['packages/*']`. Each package folder is its own Vitest project, and coverage is collected across all `packages/*/src` files.

## Consequences

- `npm test` at the root runs every package's tests, the same as a workspace file would.
- A package that needs its own settings can add a `vitest.config.js` in its folder, and Vitest will pick it up.
