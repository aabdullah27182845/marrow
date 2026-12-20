# @marrowjs/anim

Animation clips and sampling, pose blending, additive layers, masks, 1D blend trees, state machines with cross-fades, and retargeting between skeletons. No runtime dependencies.

```sh
npm install @marrowjs/anim @marrowjs/core
```

## Clips and sampling

A clip is a set of keyframe tracks, each animating one channel (translation, rotation or scale) of one bone. Tracks name their bone, so a clip plays on any skeleton that has bones with those names.

```js
import { createPose, resetToBind } from '@marrowjs/core';
import { createClip, sampleClip } from '@marrowjs/anim';

const nod = createClip({
  name: 'nod',
  tracks: [
    {
      bone: 'head', // a name, or an index
      path: 'rotation', // 'translation' | 'rotation' | 'scale'
      interpolation: 'linear', // 'step' | 'linear' | 'cubic'
      times: [0, 0.5, 1],
      values: [0, 0, 0, 1, 0.26, 0, 0, 0.97, 0, 0, 0, 1],
    },
  ],
});

const pose = createPose(skeleton);
function frame(seconds) {
  resetToBind(skeleton, pose); // sampleClip only writes the channels it animates
  sampleClip(nod, skeleton, seconds, pose); // loops; pass { loop: false } to hold the ends
}
```

- `values` holds 3 numbers per keyframe for translation and scale, 4 for rotation.
- `cubic` tracks use glTF's cubic-spline layout: in-tangent, value, out-tangent for each keyframe.
- `createClip` validates the tracks, copies their data into typed arrays and computes `duration`, the last keyframe time across all tracks.
- Sampling at a keyframe time returns that keyframe exactly. Rotations are normalised after interpolation. Tracks for bones the skeleton doesn't have are skipped.

## Blending

| Export                                  | Notes                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| `blendPoses(a, b, t, out)`              | Lerps translations and scales, slerps rotations. `t` is clamped; 0 and 1 copy exactly |
| `subtractPoses(pose, reference, out)`   | An additive pose: how `pose` differs from `reference`                                 |
| `addPoses(base, additive, weight, out)` | Applies an additive pose on top of `base`, scaled by `weight`                         |
| `createMask(skeleton, bones, opts?)`    | A per-bone weight array: 1 on the named bones and, by default, their descendants      |
| `applyMask(pose, base, mask)`           | Moves each bone from `base` toward `pose` by its mask weight, in place                |

`out` may be one of the inputs in every pose function. `createMask` options are `{ descendants = true, weight = 1 }`.

```js
// Wave with the upper body while the legs keep walking.
const upper = createMask(skeleton, ['spine']);
sampleClip(walk, skeleton, t, walkPose);
sampleClip(wave, skeleton, t, wavePose);
applyMask(wavePose, walkPose, upper); // wavePose now waves above the spine, walks below

// A nod layered on any base pose.
const nodDelta = subtractPoses(nodPose, bindPose, createPose(skeleton));
addPoses(walkPose, nodDelta, 0.5, walkPose);
```

Additive rotations post-multiply (`base * slerp(identity, additive, weight)`), so a difference recorded on one base pose applies in the bone's own frame on another. Scales multiply and translations add.

## Blend trees

`createBlendTree1D({ clips, thresholds, sync })` places clips along one parameter, such as speed. Between two thresholds it blends their clips; outside the range the end clip plays alone.

```js
const locomotion = createBlendTree1D({
  clips: [idle, walk, run],
  thresholds: [0, 1.4, 3.6],
  sync: true,
});

let phase = 0;
function frame(dt, speed) {
  phase += dt / locomotion.duration(speed); // with sync, time is a phase in cycles
  resetToBind(skeleton, pose);
  locomotion.evaluate(speed, phase, skeleton, pose);
}
```

With `sync: true`, every clip is sampled at the same fraction of its length, so a walk and a run of different lengths keep their feet in step. `duration(param)` blends the clip lengths by the same weights. Without `sync`, `time` is in seconds.

## State machines

```js
const machine = createStateMachine({
  states: {
    idle: { motion: idle },
    move: { motion: locomotion, param: 'speed' },
    wave: { motion: waveClip, loop: false },
  },
  transitions: [
    { from: 'idle', to: 'move', condition: (p) => p.speed > 0.1, duration: 0.3 },
    { from: 'move', to: 'idle', condition: (p) => p.speed <= 0.1 },
    { from: '*', to: 'wave', condition: (p) => p.wave },
    { from: 'wave', to: 'idle', exitTime: 1 }, // after one full play
  ],
  defaultState: 'idle',
});

const params = { speed: 0, wave: false };
function frame(dt) {
  machine.update(dt, params, skeleton, pose); // writes a complete pose
}
```

- A state plays a clip or a blend tree. Trees need `param`, the name of the entry in `params` that drives them (missing entries read as 0). States also take `speed` (default 1) and `loop` (default true).
- Transitions are checked in order every update; the first match fires. `from: '*'` matches any state except the target. Each transition needs a `condition`, an `exitTime` (in cycles of the source state) or both. `duration` defaults to 0.25 seconds; 0 switches instantly.
- During a fade the source keeps playing and the target's weight rises linearly. If another transition fires mid-fade, the current blend is frozen and faded from, so there is never a jump.
- `machine.state`, `machine.previousState` (during a fade), `machine.fadeWeight` and `machine.time` describe the current state. `machine.reset(name?)` jumps to a state, or to the default.
- `update` always writes every bone, starting from the bind pose.

## Retargeting

```js
const boneMap = autoBoneMap(source, target); // { hips: 'mixamorig:Hips', ... }
const retarget = createRetargeter(source, target, boneMap);
retarget.apply(sourcePose, targetPose); // every frame
```

| Export                                      | Notes                                                                      |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| `createRetargeter(source, target, boneMap)` | `.apply(sourcePose, targetPose)` writes every target bone                  |
| `autoBoneMap(source, target)`               | `{ sourceName: targetName }` for bones whose names describe the same part  |
| `canonicalBone(name)`                       | The part a name describes, such as `'left.forearm'` or `'hips'`, or `null` |

Rotations transfer in world space, so limbs point the same way even when the rigs orient their bones differently. Root bones carry the motion, scaled to the target's size; other bones keep the target's proportions. Both rigs must share a bind stance. [docs/retargeting.md](../retargeting.md) explains the method and lists every known limitation.

## Allocation and timing

Every per-frame function allocates nothing after its first call for a skeleton, which `blend-alloc.test.js` and `retarget-alloc.test.js` check. On a 60-bone skeleton (i7-1165G7, Node 24): `blendPoses` about 4 µs, `addPoses` 4 µs, a synced two-clip blend tree 26 µs, a state machine mid-fade 24 µs, and `retarget.apply` 10 µs. Design notes: [ADR 0008](../adr/0008-clip-sampling.md) (sampling), [ADR 0010](../adr/0010-blending-and-state-machines.md) (blending and state machines), [ADR 0011](../adr/0011-retargeting.md) (retargeting).
