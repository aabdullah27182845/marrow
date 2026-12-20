# Architecture decision records

Each file records one decision: the context, what was decided, and the consequences. Number files in order (`0001-short-title.md`) and never rewrite an accepted record. To change a decision, add a new record that supersedes the old one.

| ADR                                           | Decision                                                 |
| --------------------------------------------- | -------------------------------------------------------- |
| [0001](./0001-project-name.md)                | The project is called Marrow (scope amended by 0014)     |
| [0002](./0002-node-20-tooling.md)             | Pin tooling to versions that still support Node 20       |
| [0003](./0003-vitest-projects.md)             | Use Vitest `projects` instead of `vitest.workspace.js`   |
| [0004](./0004-math-api-details.md)            | Details of the math API that the brief leaves open       |
| [0005](./0005-skeleton-details.md)            | Skeleton validation and optional inverse bind matrices   |
| [0006](./0006-internal-dependencies.md)       | "Zero runtime dependencies" allows other Marrow packages |
| [0007](./0007-gltf-loader-scope.md)           | Scope and output of the glTF loader                      |
| [0008](./0008-clip-sampling.md)               | Clip sampling semantics                                  |
| [0009](./0009-ik-solvers.md)                  | IK solver design                                         |
| [0010](./0010-blending-and-state-machines.md) | Blending, blend trees and state machines                 |
| [0011](./0011-retargeting.md)                 | Retargeting                                              |
| [0012](./0012-adapters.md)                    | Three.js and React adapters                              |
| [0013](./0013-release-preparation.md)         | Release preparation for 0.1.0                            |
| [0014](./0014-npm-scope.md)                   | Packages use the `@marrowjs` npm scope                   |
