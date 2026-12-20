# Benchmarks

Mean time per call, measured with `npm run bench` (Vitest's `bench`, built on tinybench). Each figure is the faster of two full runs.

**Machine:** Intel Core i7-1165G7 laptop (4 cores, 2.8 GHz base), Fedora Linux, Node 24.22. Laptop timings vary by 30 to 50% between runs with temperature and power state, so read these as orders of magnitude and compare rows with each other rather than across machines.

## Forward kinematics (`@marrowjs/core`)

| Benchmark                              | 100 bones | 10,000 bones |
| -------------------------------------- | --------: | -----------: |
| `computeWorld`                         |   11.5 µs |      1.08 ms |
| `computeWorld` + `computeSkinMatrices` |   19.5 µs |      1.74 ms |

## Inverse kinematics (`@marrowjs/ik`)

| Benchmark                     | 3-bone chain | 20-bone chain |
| ----------------------------- | -----------: | ------------: |
| `solveTwoBone`                |       3.1 µs |        8.8 µs |
| `solveLookAt`                 |       2.2 µs |        6.1 µs |
| `solveFABRIK` (10 iterations) |       5.6 µs |       46.6 µs |
| `solveCCD` (10 iterations)    |       8.3 µs |        235 µs |

For the 20-bone chain, two-bone and look-at still act on three bones and one bone, but read and write a longer chain's world transforms. CCD's cost grows with the square of the chain length.

## Animation (`@marrowjs/anim`, 60-bone skeleton)

| Benchmark                              |    Time |
| -------------------------------------- | ------: |
| `blendPoses`                           |  3.7 µs |
| `addPoses`                             |  4.4 µs |
| Blend tree: sample two clips and blend | 26.3 µs |
| State machine `update`, mid cross-fade | 24.4 µs |
| `retarget.apply`                       | 10.5 µs |
| `autoBoneMap` (once, at setup)         |  268 µs |

## Three.js adapter (`@marrowjs/three`, 100 bones)

| Benchmark                                            |    Time |
| ---------------------------------------------------- | ------: |
| `syncToThree`                                        | 11.4 µs |
| Marrow: `computeWorld` + `computeSkinMatrices`       | 19.7 µs |
| Three: `group.updateMatrixWorld` + `skeleton.update` | 15.7 µs |

Three.js computes world and skinning matrices slightly faster than Marrow here. `syncToThree` spends most of its time in Three's `position`, `quaternion` and `scale` setters, which also keep each bone's Euler angles in sync. When you render with Three, let it compute the matrices.

## What a frame costs

A 60-bone character running a state machine mid-fade, two-bone IK on both legs and look-at on the head, then FK and skinning matrices, adds up to roughly 24 + 2 × 3 + 2 + 12 ≈ 45 µs. That's under 0.3% of a 60 Hz frame, so a few hundred such characters fit in one frame's budget on this laptop before rendering.

## Allocation

Every per-frame function above allocates nothing in steady state. The allocation tests (`*-alloc.test.js` in each package) run the hot paths tens of thousands of times and check that V8's young generation doesn't grow, on Node 20, 22 and 24.

## Running them yourself

```sh
npm run bench                                       # everything
npx vitest bench --run packages/ik/test/ik.bench.js # one file
```

The benchmark files live next to the tests: `packages/core/test/fk.bench.js`, `packages/ik/test/ik.bench.js`, `packages/anim/test/blend.bench.js`, `packages/anim/test/retarget.bench.js` and `packages/three/test/three.bench.js`.
