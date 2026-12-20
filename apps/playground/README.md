# Marrow playground

A Vite and React app for trying Marrow in the browser, with four modes.

- **Clips** loads the generated tentacle asset with `@marrowjs/gltf`, samples the selected clip with `@marrowjs/anim`, runs forward kinematics with `@marrowjs/core`, and draws the result with Three.js.
- **IK** builds a nine-joint tentacle in code (`src/tentacle.js`) and solves it toward a target you drag with a gizmo, using `@marrowjs/ik`. Open it directly at `/#ik`.
- **Blending** plays procedural idle, walk, run and wave clips (`src/biped-clips.js`) on a blocky biped built in code (`src/biped.js`), mixed with `@marrowjs/anim`'s blending functions. Open it directly at `/#blend`.
- **Retarget** plays those clips on the biped and retargets them, with `@marrowjs/anim`'s `autoBoneMap` and `createRetargeter`, onto a second biped with longer legs, a shorter torso, Mixamo bone names and bones that point along their local +Y. Open it directly at `/#retarget`.

Meshes are `THREE.SkinnedMesh`es skinned on the GPU. `src/rig-view.js` builds a matching `THREE.Skeleton` with `@marrowjs/three`'s `createThreeSkeleton` and writes each frame's pose into it with `syncToThree`. The frame loop is `@marrowjs/react`'s `useAnimationClock`: `App.jsx` subscribes the viewport's `frame(dt)` to it, so frames never re-render React.

```sh
npm run dev -w @marrowjs/playground      # start the dev server
npm run build -w @marrowjs/playground    # build a static site into apps/playground/dist
npm run preview -w @marrowjs/playground  # serve the built site
```

In clip mode you can open your own `.glb` or `.gltf` file (with embedded buffers) from the side panel. The panel also has clip selection, play and pause, scrubbing, speed, looping, and mesh and bone visibility.

In IK mode the panel picks the solver (two-bone, CCD, FABRIK or look-at) and shows the settings that solver uses: constraints (none, a hinge on every joint, or a ball and twist limit on every joint) and iterations for CCD and FABRIK, a draggable pole target for two-bone, and a maximum turn angle for look-at. Weight blends the result with the bind pose, and the target can be animated. The target sphere turns green when the solver reaches it. Two-bone treats the whole tentacle as a limb that bends at its middle joint.

Blending mode has three demos:

- **Two clips** blends any two clips with a slider. A mask option limits clip B to the spine and everything above it, so the figure can wave while its legs keep walking.
- **Blend tree** is a 1D blend tree of idle, walk and run on a speed slider. The clips play in step, so the feet stay in phase as the speed changes.
- **State machine** cross-fades between idle and the walk/run tree as the speed crosses 0.1 m/s. The Wave button plays a one-shot wave the next time the figure is idle, and it returns to idle when the wave ends. A status line shows the current state and any cross-fade in progress.

In retarget mode the panel picks the clip and speed and lists the bones `autoBoneMap` matched. A toggle copies local rotations and the hips translation straight across instead of retargeting, which folds the second character up and sinks it into the floor.

Per-frame work stays out of React state. Each frame, `src/viewport.js` reads a settings object that React writes to, and updates the time, reached and state readouts through refs. The IK demo (`src/ik-demo.js`) builds its solver options once and updates them in place, so solving every frame allocates nothing.
