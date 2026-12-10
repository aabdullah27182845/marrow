# @marrow/anim

Animation clips and sampling. Blending, blend trees and state machines arrive in M4, and retargeting in M5. No runtime dependencies.

```js
import { createPose, resetToBind } from '@marrow/core';
import { createClip, sampleClip } from '@marrow/anim';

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

## API

| Export                                          | Notes                                                                   |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `createClip({ name, tracks })`                  | Validates tracks, copies data into `Float32Array`s, computes `duration` |
| `sampleClip(clip, skeleton, time, pose, opts?)` | Writes animated channels into `pose`. Allocation-free                   |

- `values` holds 3 numbers per keyframe for translation and scale, and 4 for rotation (`[x, y, z, w]`).
- `cubic` tracks use glTF's cubic-spline layout: three entries per keyframe, in the order in-tangent, value, out-tangent.
- Sampling at a keyframe time returns the stored keyframe value exactly.
- Tracks whose bone is missing from the skeleton are skipped.

See [ADR 0008](../../docs/adr/0008-clip-sampling.md) for looping, clamping and other edge cases.
