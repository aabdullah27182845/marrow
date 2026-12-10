# Ideas

Ideas that are out of scope for the current milestone go here, so they are not lost and do not creep into the work in progress. Add one bullet per idea with a sentence of context.

- **glTF: optionally fold non-joint ancestors into root bones.** Today a scaled or rotated "Armature" node above the root joint is ignored ([ADR 0007](./adr/0007-gltf-loader-scope.md)). An option could bake its world transform into the root's bind pose, or return it separately.
- **glTF: expose the skinned mesh node's world transform** so renderers can place meshes exactly as authored.
- **glTF: sparse accessors.** These are rare in skinned assets but valid glTF. The loader currently throws on them.
- **glTF: an async `fetchGLTF(url)` helper** that resolves external `.bin` URIs relative to the file and then calls `loadGLTF`.
- **Playground: GPU skinning.** The M2 playground skins on the CPU to keep the demo independent of Three's skeleton. The M6 adapter can switch it to `THREE.SkinnedMesh`.
- **anim: cache the last keyframe index per track** so sampling a playing clip skips the binary search in the common case. This needs a small per-player state object, which fits with the state machine work in M4.
