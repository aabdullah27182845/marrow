# 0010: Blending, blend trees and state machines

- **Status:** accepted
- **Date:** 2026-12-11

## Context

Section 6.3 of the [brief](../brief.md) names `blendPoses(a, b, t, out)`, `addPoses(base, additive, weight, out)`, `applyMask(pose, bind, mask)`, `createBlendTree1D({ clips, thresholds })` with `.evaluate(param, time, skeleton, out)`, and `createStateMachine({ states, transitions, defaultState })` with `.update(dt, params, skeleton, out)` and transitions `{ from, to, condition(params), duration }`. It leaves open what an additive pose is, what a mask blends toward, how clips of different lengths share a tree, what a state is, and what happens when a cross-fade is interrupted.

## Decision

**Blending.** `blendPoses` lerps translations and scales and slerps rotations along the shortest path. `t` is clamped to `[0, 1]`, and the ends copy the inputs exactly rather than computing them, so `t = 0` and `t = 1` give back `a` and `b` bit for bit. All pose functions accept anything shaped like a pose and allow `out` to be one of the inputs.

**Additive poses** hold differences from a reference pose. `subtractPoses(pose, reference, out)` makes one: translations subtract, scales divide (a zero reference scale gives a ratio of 1), and rotations become `inverse(reference) * pose`. `addPoses` applies one: translations add, scales multiply, and rotations post-multiply, `base * slerp(identity, additive, weight)`. Post-multiplying applies the difference in the bone's own frame, so a nod made on one base pose still nods on another. The brief doesn't list `subtractPoses`, but additive layers can't be built without it.

**Masks** blend each bone from a base pose toward the pose by its weight: 1 keeps the bone, 0 replaces it with the base. The brief calls the second argument `bind`, but any pose works, which makes the same function serve both isolating bones (base = bind pose) and layering (base = another layer). `createMask(skeleton, bones)` builds masks from names, spreading to descendants by default.

**1D blend trees** place clips at strictly increasing thresholds. A parameter between two thresholds blends those two clips; outside the range, the end clip plays alone. Clips always loop. Like `sampleClip`, `evaluate` only writes channels the clips animate. With `sync: true`, `time` is a phase measured in cycles and each clip is sampled at the same fraction of its length, so a walk and a run of different lengths keep their feet in phase. Callers advance the phase by `dt / tree.duration(param)`, where `duration` blends the clip lengths with the pose weights. This stays smooth while the parameter moves, which a time in seconds can't do once the cycle length changes. Without `sync`, `time` is in seconds and every clip is sampled at it.

**States** are named entries in an object. Each plays a clip (with `speed` and `loop`) or a blend tree, which needs `param`: the name of the parameter in `params` that drives it. A missing parameter reads as 0. `update` writes a complete pose starting from the bind pose, unlike `sampleClip`, because a pose that keeps parts of the previous frame depending on which clips are fading is hard to reason about.

**Transitions** are checked in order on every update, and the first match fires. `from: '*'` matches any state other than `to`. `exitTime` (optional, in cycles of the source state: its time over its duration) delays a transition, for example until a one-shot clip has finished. Each transition needs a `condition`, an `exitTime` or both. `duration` defaults to 0.25 seconds, and 0 switches instantly. The target state starts from time 0. The source state keeps playing during the fade, and the target's weight rises linearly from 0 to 1.

**Interrupted fades.** Transitions out of the target state are checked during a fade too. When one fires, the blend at that moment is frozen into a pose and the new fade starts from it. This avoids keeping a stack of fading states while still never jumping.

**No allocation.** As in clip sampling ([ADR 0008](./0008-clip-sampling.md)), fractional values never cross internal calls as arguments: blend amounts, sample times and tree parameters pass through module-level `Float64Array`s. The state machine drives blend trees through internals shared in a module-level `WeakMap`, not through `evaluate`. Pose buffers are allocated on the first update for a skeleton. `test/blend-alloc.test.js` checks blending, a synced tree and a state machine whose fades start, finish and get interrupted.

## Consequences

- `evaluate`, `update` and the pose functions take fractional arguments, as the brief specifies. V8 boxes these at the caller when it doesn't inline the call, which costs a small allocation per call in the caller, not in Marrow. Callers that care can keep these numbers in objects or typed arrays.
- Blend trees can't contain other trees. Nesting would need a node interface shared by clips and trees, which can come later without changing the API.
- Transition conditions are plain functions, so they can read anything, but the machine can't explain why a transition did or didn't fire.
