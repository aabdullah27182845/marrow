# 0014: Packages use the `@marrowjs` npm scope

- **Status:** accepted
- **Date:** 2026-12-20
- **Amends:** [ADR 0001](./0001-project-name.md)

## Context

ADR 0001 chose the `@marrow` scope and noted that it had to be claimed before the first publish, or the packages renamed. When publishing 0.1.0, `@marrow` turned out to be an existing npm organization belonging to someone else, already holding unrelated packages. The unscoped name `marrow` is also taken.

## Decision

The packages are published as `@marrowjs/core`, `@marrowjs/ik`, `@marrowjs/anim`, `@marrowjs/gltf`, `@marrowjs/three` and `@marrowjs/react`, under the `marrowjs` npm organization. The private playground is `@marrowjs/playground`. The project is still called Marrow, and the repository and APIs don't change.

## Consequences

- Nothing had been published under `@marrow`, so no users need to migrate. The version stays `0.1.0`.
- [The brief](../brief.md) is kept as originally written. Its `@rigkit/*` names map to `@marrowjs/*`.
