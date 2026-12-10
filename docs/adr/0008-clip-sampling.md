# 0008: Clip sampling semantics

- **Status:** accepted
- **Date:** 2026-12-10

## Context

Section 6.3 of the [brief](../brief.md) defines `createClip({ name, tracks })` and `sampleClip(clip, skeleton, time, pose, { loop = true } = {})`, and requires keyframe times to sample to their keyframe values exactly. It leaves edge cases open.

## Decision

- **Only animated channels are written.** Bones and channels without a track keep whatever the pose already held. Call `resetToBind` first to start from the bind pose.
- **Bones resolve lazily and are cached.** A track's `bone` can be an index or a name. The first time a clip is sampled on a skeleton, the tracks are resolved to bone indices and cached in a `WeakMap`. Later calls don't allocate. A track whose bone is missing, or whose index is out of range, is skipped silently, so clips can target partial skeletons.
- **Looping** (the default) wraps time into `[0, duration)`. At exactly `duration` this gives the first keyframe, not the last. Negative times wrap backwards. With `{ loop: false }`, times clamp to the first and last keyframes of each track.
- **Exact keyframes.** Sample times are rounded to float32 first, the precision keyframe times are stored in, so sampling at `0.1` hits a keyframe stored as `0.1`. A sample at a keyframe time copies the stored value without doing any arithmetic.
- **Interpolation.** `linear` rotations use shortest-path slerp, and translations and scales use lerp. `cubic` follows glTF's cubic spline: tangents are scaled by the keyframe spacing, and rotations are normalised afterwards. `step` holds each keyframe until the next one.
- **Validation happens in `createClip`.** It checks bone, path and interpolation, requires strictly increasing times, and checks that each track has the right number of values. `sampleClip` does no checks.
- **The options object is optional.** It is not destructured with a default, because that would allocate an object on every call that omits it.
- **No hidden allocation.** V8 boxes fractional numbers passed to calls it doesn't inline, so the interpolation helpers exchange fractions through a module-level `Float64Array` instead of arguments. `test/sample-alloc.test.js` checks this with `GCProfiler`.

## Consequences

- Layering clips on top of each other will be handled by the blending functions in M4, not by `sampleClip`.
- To land exactly on the last keyframe of a looping clip, sample with `{ loop: false }`.
