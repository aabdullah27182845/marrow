# 0009: IK solver design

- **Status:** accepted
- **Date:** 2026-12-10

## Context

Section 6.2 of the [brief](../brief.md) lists the IK solvers and constraints, and says solvers work in world space, write back local rotations and keep bone lengths. It leaves open how chains are described, what the constraint parameters are measured against, what `up` means for look-at, and how `weight` and the return value interact.

## Decision

**How solving works.** A solver runs forward kinematics once, then works on world-space joint positions. Every change is a world rotation applied at one joint, which moves all later joints rigidly around it, so bone lengths hold by construction. The solver accumulates each chain bone's world rotation and converts back to local rotations once, at the end. This assumes uniform, positive scale on the chain and its ancestors, which is how rigs are normally built. Non-uniform scale there makes a bone's world transform more than a rotation and scale, and the result is only approximate.

**Chains.** `chain` lists bone indices from root to tip, and each must descend from the one before. The bones between two chain bones (twist bones, for example) are carried along unchanged. The tip's position is the end effector, and its own local rotation is kept. Only rotations change: translations and scales are never written. `solveTwoBone` names its three bones `root`, `mid` and `tip` with the same rules.

**Unreachable targets.** When the target is at least the chain's length from the root, CCD and FABRIK straighten the chain toward it in one step instead of iterating.

**Straight chains.** A perfectly straight chain cannot fold toward a target on its own line: every rotation CCD or FABRIK computes for it is the identity. Before iterating, if every joint lies on the line from the root through the target, the solver bends each inner joint by 0.1 radians about an axis perpendicular to the first bone. It checks for exactly this case rather than for a lack of progress, because chains held back by constraints also stop making progress, and nudging those would make them jitter from frame to frame. Two-bone fully extends toward far targets and fully folds for targets closer than the difference of its bone lengths.

**Two-bone.** The mid joint only bends about its current bend axis, so a knee or elbow keeps hinging the way the rig was built. The root then aims at the target, and with a `pole`, the limb turns about the root-to-target line so the mid joint lies on the pole's side. Without a pole the limb keeps its current bend plane. A perfectly straight limb has no bend plane: it bends toward the pole, or away from the target without one.

**Constraints** restrict a bone's rotation relative to its bind rotation, measured in the bone's own bind frame. With `local = bind * r`, they restrict `r`. `hingeConstraint` allows only rotation about `axis` within `[min, max]`. `ballConstraint` limits how far `axis` (default +Y, the glTF and Blender bone direction) can swing from its bind direction and leaves twist free. `twistConstraint` limits rotation about `axis` and leaves swing free. A chain entry can be one constraint, an array applied in order (ball then twist, typically), or null. CCD and FABRIK apply a bone's constraints every time they rotate it, and once to every constrained bone before solving, so the output always satisfies them at `weight` 1. Below weight 1 the result is blended with the incoming pose, which may not satisfy them.

**Look-at** aims the bone's local `forward` axis (default +Z) exactly at the target. It then rolls the bone about that line so its local `up` axis (default +Y) comes as close as possible to world +Y, since glTF scenes are Y-up. `maxAngle` limits the total turn away from the incoming pose. `tolerance` is in radians for look-at and in world units for the other solvers.

**Weight and return value.** `weight` blends each changed bone's local rotation with the incoming pose by slerp. At `weight` 0 nothing is solved and the pose is left untouched. The return value then describes the incoming pose. Otherwise it reports whether the solved pose, before weighting, reaches the target within `tolerance`.

**Validation on every call.** Unlike other per-frame functions ([principle 2](../../README.md#design-principles)), solvers check their options on each call. IK options are plain objects with no factory where checks could run once. The checks cost one walk up the chain and allocate nothing, and a wrong bone index would otherwise produce a silently wrong pose.

**Scratch memory.** `createIKScratch(skeleton)` preallocates all working memory. When no scratch is passed, solvers use one cached per skeleton in a `WeakMap`, so they never allocate after the first call. Fractions travel between internal functions through module-level typed arrays, as in [ADR 0008](./0008-clip-sampling.md).

## Consequences

- CCD changes every later joint at each step, so one sweep costs time proportional to the chain length squared. On long chains FABRIK is several times faster.
- CCD converges slowly when the target is far from the starting pose. Per frame, where each solve starts from the last one, the default 10 iterations are enough. The property tests give it more iterations because they start from random poses.
- Rigs whose bones point along an axis other than +Y pass `axis` to `ballConstraint` and `twistConstraint`.
