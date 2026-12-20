# @marrowjs/react

React hooks and a provider for Marrow that keep per-frame data out of React state. `react` 18 or later is a peer dependency. The package works with any renderer: it never touches the DOM or Three.js.

```jsx
import { useEffect } from 'react';
import { RigProvider, useAnimationClock, useIK, useRig } from '@marrowjs/react';
import { resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';

const ARM = { solver: 'twoBone', root: 'UpperArm.L', mid: 'LowerArm.L', tip: 'Hand.L' };

function Hero({ skeletonData, walk, onPose }) {
  return (
    <RigProvider skeleton={skeletonData}>
      <Animator walk={walk} onPose={onPose} />
    </RigProvider>
  );
}

function Animator({ walk, onPose }) {
  const { skeleton, pose } = useRig();
  const clock = useAnimationClock({ playing: true, speed: 1 });
  const { targetRef, solve } = useIK(ARM);

  useEffect(
    () =>
      clock.subscribe(({ time }) => {
        resetToBind(skeleton, pose);
        sampleClip(walk, skeleton, time, pose);
        targetRef.current.set([0.4, 1.2, 0.3]);
        solve(); // the provider's pose
        onPose(pose); // for example, syncToThree from @marrowjs/three
      }),
    [clock, skeleton, pose, walk, targetRef, solve, onPose],
  );
  return null;
}
```

None of this re-renders per frame: the component renders once, and the frame work runs in the clock's subscriber.

## API

| Export                                            | Notes                                                                                                                                                |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useAnimationClock({ playing, speed, maxDelta })` | A clock stepped every animation frame. The same object on every render, updated in place: `time`, `delta`, `subscribe(fn)`, `seek(t)`                |
| `createAnimationClock({ playing, speed })`        | The same clock without React. Call `step(dt)` yourself, for example from react-three-fiber's `useFrame`                                              |
| `useSkeleton(source)`                             | A skeleton, or one built from skeleton data, created once per `source` object                                                                        |
| `<RigProvider skeleton>`                          | Shares a skeleton (or skeleton data) and one pose of it with its children                                                                            |
| `useRig()`                                        | `{ skeleton, pose }` from the nearest `RigProvider`                                                                                                  |
| `useIK(options)`                                  | `{ targetRef, solve(pose?) }`. `options` picks a solver (`twoBone`, `ccd`, `fabrik`, `lookAt`) and passes the rest to it; bones may be given by name |

- `targetRef.current` starts as a `Float64Array` `[x, y, z]`. Write into it, or replace it with any `[x, y, z]`.
- `solve` is stable across renders and uses the latest options. It resolves bone names once per options object, so define options outside the component or memoise them if you solve every frame and re-render often.
- `maxDelta` (default 0.1 s) caps the time between frames, so a tab that was hidden doesn't jump ahead.
- Stepping a clock and calling `solve` allocate nothing.

A render-counter test checks that a component using `useAnimationClock` commits once while the clock runs for 60 frames. See [ADR 0012](../../docs/adr/0012-adapters.md).

Full documentation: [docs/packages/react.md](https://github.com/aabdullah27182845/marrow/blob/main/docs/packages/react.md).
