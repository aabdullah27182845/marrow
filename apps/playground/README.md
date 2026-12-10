# Marrow playground

A Vite and React app for trying Marrow in the browser. It loads the generated tentacle asset with `@marrow/gltf`, samples the selected clip with `@marrow/anim`, runs forward kinematics and skinning matrices with `@marrow/core`, and draws the result with Three.js. Skinning runs on the CPU in `src/skinning.js`.

```sh
npm run dev -w @marrow/playground      # start the dev server
npm run build -w @marrow/playground    # build a static site into apps/playground/dist
npm run preview -w @marrow/playground  # serve the built site
```

You can open your own `.glb` or `.gltf` file (with embedded buffers) from the side panel. The panel also has clip selection, play and pause, scrubbing, speed, looping, and mesh and bone visibility.

Per-frame work stays out of React state. The animation loop in `src/viewport.js` reads a settings object that React writes to, and updates the time readout through refs.
