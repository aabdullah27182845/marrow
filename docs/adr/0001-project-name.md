# 0001: The project is called Marrow

- **Status:** accepted; the scope is amended by [ADR 0014](./0014-npm-scope.md), which renames the packages to `@marrowjs/*`
- **Date:** 2026-12-10

## Context

The original project brief used the working name "Rigkit" and the npm scope `@rigkit`.

## Decision

The project is named **Marrow**. Packages use the `@marrow` scope: `@marrow/core`, `@marrow/ik`, `@marrow/anim`, `@marrow/gltf`, `@marrow/three` and `@marrow/react`. The API in the brief is otherwise unchanged.

## Consequences

- Every reference to `@rigkit/*` in the brief maps to the matching `@marrow/*` package.
- The `@marrow` npm scope has not been reserved yet. It must be checked and claimed before the first publish, or the packages must be renamed in a new ADR.
