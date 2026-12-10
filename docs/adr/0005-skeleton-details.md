# 0005: Skeleton validation and optional inverse bind matrices

- **Status:** accepted
- **Date:** 2026-12-10

## Context

Section 6.1 of the [brief](../brief.md) defines `createSkeleton(data)` with names, parents and bind TRS, and says the skeleton exposes `inverseBind`. It does not say where `inverseBind` comes from, whether several roots are allowed, or how to treat duplicate names. glTF skins store their own inverse bind matrices, which do not always match the joints' rest transforms.

## Decision

- **`data.inverseBind`** is an optional `16n`-element array. When given, it is copied as is. When omitted, it is computed by running forward kinematics on the bind pose and inverting each world matrix. A singular bind matrix throws.
- **Several roots are allowed.** Any bone may have parent `-1`, as long as every other bone satisfies `parents[i] < i`.
- **Names must be unique strings.** Duplicates throw, so `indexOf` is never ambiguous. Loaders must make names unique before calling `createSkeleton`.
- **At most 32,767 bones**, the largest index an `Int16Array` can hold.
- The skeleton object and its `names` array are frozen. The typed arrays are copies of the input, so later changes to the input do not leak in.
- `computeWorld` and `computeSkinMatrices` do not validate their arguments, so they can stay fast.

## Consequences

- The glTF loader in M2 can pass a skin's inverse bind matrices straight through.
- Freezing stops properties from being reassigned, but typed-array contents can still be written. That is accepted, because copying them on every read would cost too much.
