# Marrow documentation

Start with the [main README](../README.md) for the quick start, then pick what you need.

## Packages

| Page                                 | Covers                                                           |
| ------------------------------------ | ---------------------------------------------------------------- |
| [@marrow/core](./packages/core.md)   | Maths, skeletons, poses, forward kinematics, skinning matrices   |
| [@marrow/ik](./packages/ik.md)       | Two-bone, CCD, FABRIK and look-at solvers, joint constraints     |
| [@marrow/anim](./packages/anim.md)   | Clips, blending, masks, blend trees, state machines, retargeting |
| [@marrow/gltf](./packages/gltf.md)   | Loading `.glb` and `.gltf` files                                 |
| [@marrow/three](./packages/three.md) | Animating Three.js meshes, drawing Marrow skeletons with Three   |
| [@marrow/react](./packages/react.md) | Frame clock, skeleton and IK hooks, `RigProvider`                |

## Guides and background

- [Architecture](./architecture.md): packages, data model, the frame pipeline, performance rules and testing.
- [Retargeting](./retargeting.md): how clips move between skeletons, and the known limitations.
- [Benchmarks](./benchmarks.md): timings for every per-frame function.
- [Architecture decision records](./adr/README.md): why things are the way they are.

## Contributing

- [CONTRIBUTING.md](../CONTRIBUTING.md): setup, scripts, conventions and the release process.
- [Seed issues](./seed-issues.md): scoped starter tasks with acceptance criteria.
- [Ideas](./ideas.md): out-of-scope ideas waiting for a milestone.
- [The original brief](./brief.md): the API contract and milestones Marrow was built against.
