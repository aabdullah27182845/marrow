# 0011: Retargeting

- **Status:** accepted
- **Date:** 2026-12-12

## Context

Section 6.3 of the [brief](../brief.md) names `createRetargeter(srcSkeleton, dstSkeleton, boneMap)` with `.apply(srcPose, dstPose)` and an `autoBoneMap`. Its M5 tests require that an identical skeleton gives back the same pose, a skeleton scaled 2x doubles root translation and keeps rotations, and skeletons with different rest rotations still point their limbs the same way in the world. It leaves open which space rotations transfer in, which bones translate, what happens to unmapped bones, and how bone names are matched.

## Decision

**World-space rotation transfer.** A mapped target bone's world rotation is the source bone's world rotation times a fixed correction, `inverse(sourceBindWorld) * targetBindWorld`, computed once in the factory. This is the simplest rule that passes the different-rest-rotation test, and it reduces to copying local rotations when the rigs are identical. The alternative, copying local rotations with a per-bone rest-pose correction (`inverse(sourceBind) * sourceLocal * targetBind`), only matches world directions when parents line up too, so a difference near the hips would spread down every chain.

**Roots carry the motion.** A root is a mapped target bone with no mapped ancestor. It takes the source root's translation away from bind, moved from the source parent's world frame into the target parent's frame, times the ratio of the two roots' bind offset lengths. That ratio is the height ratio for a hips bone placed above the origin, which is the usual humanoid layout, and it gives exactly 2 for the 2x test. Roots at the origin fall back to the ratio of summed non-root bone lengths. Every other bone keeps its target bind translation, which keeps the target's proportions and its own limb lengths.

**Complete output.** `apply` writes every target bone: unmapped bones get their bind transform, matching state machines ([ADR 0010](./0010-blending-and-state-machines.md)), so the result never depends on what the pose held before.

**Name matching by body part.** `autoBoneMap` reduces each name to a canonical part (`left.forearm`, `hips`, `right.index.2`) by splitting words, dropping namespaces and exporter noise, reading sides, and looking up synonyms. Spine bones form a chain matched by depth order, ends first. This handles the common rigs (Mixamo, Unreal, Blender, generic) without a table per rig, and the canonical names are exported as `canonicalBone` so callers can debug a map. The result is a plain editable object, and `createRetargeter` validates it, not `autoBoneMap`.

**No allocation.** All buffers are allocated in the factory. Quaternion work runs through offset-based helpers in `quat-at.js` on `Float64Array`s, so `apply` passes only integers and arrays between functions. `test/retarget-alloc.test.js` checks it.

## Consequences

- Both skeletons need the same bind stance. This is documented in [retargeting.md](../retargeting.md) with the other limitations, and a stance-matching step could be added later without changing the API.
- Foot sliding and contact are left to IK after `apply`.
- `apply` takes no weight. Blending a retargeted pose with another is a `blendPoses` call on the target.
