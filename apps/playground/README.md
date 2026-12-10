# Marrow playground

A Vite and React app for trying Marrow in the browser, with two modes.

- **Clips** loads the generated tentacle asset with `@marrow/gltf`, samples the selected clip with `@marrow/anim`, runs forward kinematics and skinning matrices with `@marrow/core`, and draws the result with Three.js.
- **IK** builds a nine-joint tentacle in code (`src/tentacle.js`) and solves it toward a target you drag with a gizmo, using `@marrow/ik`. Open it directly at `/#ik`.

Skinning runs on the CPU in `src/skinning.js`.

```sh
npm run dev -w @marrow/playground      # start the dev server
npm run build -w @marrow/playground    # build a static site into apps/playground/dist
npm run preview -w @marrow/playground  # serve the built site
```

In clip mode you can open your own `.glb` or `.gltf` file (with embedded buffers) from the side panel. The panel also has clip selection, play and pause, scrubbing, speed, looping, and mesh and bone visibility.

In IK mode the panel picks the solver (two-bone, CCD, FABRIK or look-at) and shows the settings that solver uses: constraints (none, a hinge on every joint, or a ball and twist limit on every joint) and iterations for CCD and FABRIK, a draggable pole target for two-bone, and a maximum turn angle for look-at. Weight blends the result with the bind pose, and the target can be animated. The target sphere turns green when the solver reaches it. Two-bone treats the whole tentacle as a limb that bends at its middle joint.

Per-frame work stays out of React state. The animation loop in `src/viewport.js` reads a settings object that React writes to, and updates the time and reached readouts through refs. The IK demo (`src/ik-demo.js`) builds its solver options once and updates them in place, so solving every frame allocates nothing.
