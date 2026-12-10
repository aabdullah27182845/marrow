# 0006: "Zero runtime dependencies" allows other Marrow packages

- **Status:** accepted
- **Date:** 2026-12-10

## Context

The [brief](../brief.md) says `core`, `ik`, `anim` and `gltf` have zero runtime dependencies. Taken literally, `@marrow/gltf` could not call `createSkeleton` from `@marrow/core` or `createClip` from `@marrow/anim`, and would have to copy them. `@marrow/ik` will face the same problem in M3.

## Decision

These four packages have **no third-party runtime dependencies**. They may depend on each other through `dependencies` entries such as `"@marrow/core": "0.0.0"`. npm workspaces link these locally, and Changesets keeps their versions in step.

- `@marrow/anim` needs nothing at runtime. It uses `@marrow/core` only in tests, as a dev dependency.
- `@marrow/gltf` depends on `@marrow/core` and `@marrow/anim`.

Each package's smoke test checks that every runtime dependency starts with `@marrow/`.

## Consequences

- Installing `@marrow/gltf` also installs `@marrow/core` and `@marrow/anim`, but nothing from outside the project.
- Internal dependencies must not form a cycle.
