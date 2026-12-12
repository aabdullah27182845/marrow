# Ideas

Ideas that are out of scope for the current milestone go here, so they are not lost and do not creep into the work in progress. Add one bullet per idea with a sentence of context.

- **glTF: optionally fold non-joint ancestors into root bones.** Today a scaled or rotated "Armature" node above the root joint is ignored ([ADR 0007](./adr/0007-gltf-loader-scope.md)). An option could bake its world transform into the root's bind pose, or return it separately.
- **glTF: expose the skinned mesh node's world transform** so renderers can place meshes exactly as authored.
- **glTF: sparse accessors.** These are rare in skinned assets but valid glTF. The loader currently throws on them.
- **glTF: an async `fetchGLTF(url)` helper** that resolves external `.bin` URIs relative to the file and then calls `loadGLTF`.
- **Playground: GPU skinning.** The M2 playground skins on the CPU to keep the demo independent of Three's skeleton. The M6 adapter can switch it to `THREE.SkinnedMesh`.
- **ik: make a CCD sweep linear in chain length.** Each CCD step updates every later joint, so a sweep costs time proportional to the chain length squared ([ADR 0009](./adr/0009-ik-solvers.md)). Updating later joints lazily, only when the sweep reaches them, would make it linear.
- **anim: cache the last keyframe index per track** so sampling a playing clip skips the binary search in the common case. This needs a small per-player state object, which each state machine state could own.
- **anim: nested and 2D blend trees.** A tree can only hold clips today ([ADR 0010](./adr/0010-blending-and-state-machines.md)). A shared node interface for clips and trees would allow nesting, and a 2D tree (direction and speed) is the usual next step for locomotion.
- **anim: sync markers.** Synced blend trees line clips up by phase, which assumes every clip starts on the same foot. Named markers (left foot down) would align clips that don't.
- **anim: match bind stances when retargeting.** Retargeting assumes both rigs share a bind stance ([retargeting.md](./retargeting.md)). A helper could rotate a target's arms from an A-pose into the source's T-pose (or the reverse) before building the retargeter.
- **anim: contact-preserving retargeting.** Run two-bone IK on the legs after `apply` so feet planted in the source stay planted on the target.
