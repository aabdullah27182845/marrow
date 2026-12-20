# @marrowjs/react

React hooks and a provider that run Marrow animation without re-rendering every frame. `react` 18 or later is a peer dependency. The package never touches the DOM or Three.js, so it works with `react-dom`, react-three-fiber or any other renderer.

```sh
npm install @marrowjs/react @marrowjs/core @marrowjs/ik react
```

## The rule

Per-frame data never goes through React state. A component renders once; its frame work runs in a clock subscriber (or another loop) and writes into typed arrays and renderer objects directly. Every hook here follows that rule: they return stable objects that change in place.

## Example

```jsx
import { useEffect } from 'react';
import { resetToBind } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { RigProvider, useAnimationClock, useIK, useRig } from '@marrowjs/react';

const ARM = { solver: 'twoBone', root: 'UpperArm.L', mid: 'LowerArm.L', tip: 'Hand.L' };

export function Hero({ skeletonData, walk, onPose }) {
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

## API

### `useAnimationClock({ playing = true, speed = 1, maxDelta = 0.1 })`

Returns a clock stepped once per `requestAnimationFrame` while the component is mounted. It's the same object on every render.

| Member                | Notes                                                            |
| --------------------- | ---------------------------------------------------------------- |
| `time`                | Animation seconds so far                                         |
| `delta`               | Animation seconds added by the last step; 0 while paused         |
| `playing`, `speed`    | Kept in sync with the hook's options                             |
| `subscribe(listener)` | Calls `listener(clock)` after every step; returns an unsubscribe |
| `seek(time)`          | Jumps to `time` without notifying                                |
| `step(dt)`            | Advances by `dt` real seconds and notifies subscribers           |

Changing `playing` or `speed` updates the clock without restarting it. Real time between frames is capped at `maxDelta`, so a tab that was hidden doesn't jump ahead when it comes back.

### `createAnimationClock({ playing, speed })`

The same clock without React or `requestAnimationFrame`. Step it yourself, for example from react-three-fiber:

```jsx
const [clock] = useState(() => createAnimationClock());
useFrame((_, dt) => clock.step(dt));
```

### `useSkeleton(source)`

Returns `source` if it's already a skeleton, builds one with `createSkeleton` if it's skeleton data, or returns `null` for `null`. The result is memoised on the `source` object, so keep `source` stable: a module constant, state, or `useMemo`.

### `<RigProvider skeleton>` and `useRig()`

`RigProvider` accepts a skeleton or skeleton data and shares `{ skeleton, pose }` with everything below it. The pose is created once per skeleton, and frame loops write into it in place. `useRig()` reads the nearest provider and throws a clear error when there isn't one.

### `useIK(options)`

Returns `{ targetRef, solve }` for one of `@marrowjs/ik`'s solvers.

- `options.solver` is `'twoBone'`, `'ccd'`, `'fabrik'` or `'lookAt'`. Every other option passes to the solver, except that `root`, `mid`, `tip`, `bone` and `chain` entries may be bone names.
- `options.skeleton` defaults to the provider's skeleton, and `solve(pose)` defaults to the provider's pose.
- `targetRef.current` starts as a `Float64Array` `[x, y, z]`. Write into it, or replace it with any `[x, y, z]`.
- `solve` is stable across renders, uses the latest options, and returns whether the target was reached. Bone names are resolved once per options object, so define options outside the component or memoise them.

## Guarantees

- A render-counter test checks that a component using `useAnimationClock` commits once while the clock runs 60 frames.
- Stepping a clock and calling `solve` allocate nothing.
- Source uses `createElement`, not JSX, so the package imports without a JSX transform ([ADR 0012](../adr/0012-adapters.md)).
