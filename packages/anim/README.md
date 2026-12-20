# @marrowjs/anim

Animation clips, sampling, blending, additive layers, masks, 1D blend trees and state machines with cross-fades, and retargeting between skeletons. No runtime dependencies.

```js
import { createPose, resetToBind } from '@marrowjs/core';
import { createClip, sampleClip } from '@marrowjs/anim';

const clip = createClip({
  name: 'nod',
  tracks: [
    {
      bone: 'head', // a bone name, or an index
      path: 'rotation', // 'translation' | 'rotation' | 'scale'
      interpolation: 'linear', // 'step' | 'linear' | 'cubic'
      times: [0, 0.5, 1],
      values: [0, 0, 0, 1, 0.26, 0, 0, 0.97, 0, 0, 0, 1],
    },
  ],
});

const pose = createPose(skeleton);
function frame(seconds) {
  resetToBind(skeleton, pose); // sampleClip only writes animated channels
  sampleClip(clip, skeleton, seconds, pose); // loops by default; pass { loop: false } to clamp
}
```

## Blend trees and state machines

```js
import { createBlendTree1D, createStateMachine } from '@marrowjs/anim';

// Clips placed along a speed parameter, played in step so feet stay in phase.
const locomotion = createBlendTree1D({
  clips: [idle, walk, run],
  thresholds: [0, 1.4, 3.6],
  sync: true,
});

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
  machine.update(dt, params, skeleton, pose); // writes a full pose
}
```

## Retargeting

```js
import { autoBoneMap, createRetargeter } from '@marrowjs/anim';

const retarget = createRetargeter(source, target, autoBoneMap(source, target));
retarget.apply(sourcePose, targetPose); // every frame, after posing the source
```

## API

| Export                                                      | Notes                                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `createClip({ name, tracks })`                              | Validates tracks, copies data into `Float32Array`s, computes `duration`                                   |
| `sampleClip(clip, skeleton, time, pose, opts?)`             | Writes animated channels into `pose`                                                                      |
| `blendPoses(a, b, t, out)`                                  | Lerps translations and scales, slerps rotations along the shortest path. `t` clamps                       |
| `subtractPoses(pose, reference, out)`                       | Makes an additive pose: the difference of `pose` from `reference`                                         |
| `addPoses(base, additive, weight, out)`                     | Layers an additive pose on `base`. Rotations post-multiply                                                |
| `applyMask(pose, base, mask)`                               | Moves each bone from `base` toward `pose` by its mask weight, in place                                    |
| `createMask(skeleton, bones, opts?)`                        | A mask with weight 1 on the named bones and, by default, their descendants                                |
| `createBlendTree1D({ clips, thresholds, sync })`            | `.evaluate(param, time, skeleton, out)` and `.duration(param)`                                            |
| `createStateMachine({ states, transitions, defaultState })` | `.update(dt, params, skeleton, out)`, `.reset(name?)`, `.state`, `.previousState`, `.fadeWeight`, `.time` |
| `createRetargeter(source, target, boneMap)`                 | `.apply(sourcePose, targetPose)` writes every target bone                                                 |
| `autoBoneMap(source, target)`                               | Matches bones by body part: `{ sourceName: targetName }`                                                  |
| `canonicalBone(name)`                                       | The body part a name describes, such as `'left.forearm'`, or `null`                                       |

- Every per-frame function is allocation-free after its first call for a skeleton, and every pose function allows `out` to be one of its inputs.
- `values` holds 3 numbers per keyframe for translation and scale, and 4 for rotation (`[x, y, z, w]`).
- `cubic` tracks use glTF's cubic-spline layout: three entries per keyframe, in the order in-tangent, value, out-tangent.
- Sampling at a keyframe time returns the stored keyframe value exactly, and `blendPoses` at `t = 0` or `1` returns its inputs exactly.
- With `sync: true`, a blend tree's `time` is a phase in cycles: advance it by `dt / tree.duration(param)`. State machines do this for you.
- Transitions fire in order, first match wins. `from: '*'` matches any other state. `exitTime` is measured in cycles of the source state. An interrupted fade freezes its current blend and fades from that.

See [ADR 0008](../../docs/adr/0008-clip-sampling.md) for clip sampling edge cases and [ADR 0010](../../docs/adr/0010-blending-and-state-machines.md) for blending and state machine semantics. [docs/retargeting.md](../../docs/retargeting.md) explains retargeting and its limitations.

Full documentation: [docs/packages/anim.md](https://github.com/aabdullah27182845/marrow/blob/main/docs/packages/anim.md).
