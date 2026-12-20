# 0006: "Zero runtime dependencies" allows other Marrow packages

- **Status:** accepted
- **Date:** 2026-12-10

## Context

The [brief](../brief.md) says `core`, `ik`, `anim` and `gltf` have zero runtime dependencies. Taken literally, `@marrowjs/gltf` could not call `createSkeleton` from `@marrowjs/core` or `createClip` from `@marrowjs/anim`, and would have to copy them. `@marrowjs/ik` will face the same problem in M3.

## Decision

These four packages have **no third-party runtime dependencies**. They may depend on each other through `dependencies` entries such as `"@marrowjs/core": "0.0.0"`. npm workspaces link these locally, and Changesets keeps their versions in step.

- `@marrowjs/anim` needs nothing at runtime. It uses `@marrowjs/core` only in tests, as a dev dependency.
- `@marrowjs/gltf` depends on `@marrowjs/core` and `@marrowjs/anim`.

Each package's smoke test checks that every runtime dependency starts with `@marrowjs/`.

## Consequences

- Installing `@marrowjs/gltf` also installs `@marrowjs/core` and `@marrowjs/anim`, but nothing from outside the project.
- Internal dependencies must not form a cycle.
