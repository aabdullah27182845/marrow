# 0007: Scope and output of the glTF loader

- **Status:** accepted
- **Date:** 2026-12-10

## Context

Section 6.4 of the [brief](../brief.md) gives `loadGLTF(arrayBufferOrJsonWithBuffers) -> { skeletons, clips, meshes? }` and asks for a minimal parser that supports `.glb` and `.gltf` with embedded buffers or data URIs. Several details are left open.

## Decision

**Input.** `loadGLTF` is synchronous and accepts:

- an `ArrayBuffer` or typed array holding a `.glb` file or `.gltf` JSON text,
- `.gltf` JSON as a string or as a parsed object,
- `{ json, buffers }`, where `buffers[i]` supplies the bytes for an external `json.buffers[i].uri`.

It never fetches anything itself. Only glTF 2.x is accepted.

**Output.** `{ skeletons, clips, meshes, skins }`:

- `skeletons[i]` is a Marrow skeleton for glTF skin `i`.
- `skins[i]` holds the same skeleton plus `jointToBone`, which maps `skin.joints` order to bone order, and `boneToNode`, which maps bones back to glTF nodes.
- `clips[i]` is glTF animation `i`. Each track names its bone by the target node's name, so a clip plays on any skeleton with matching bone names. `STEP`, `LINEAR` and `CUBICSPLINE` map to `step`, `linear` and `cubic`, and cubic values keep glTF's in-tangent, value, out-tangent layout. Morph target `weights` channels are skipped.
- `meshes[i]` has positions, normals, indices, joints and weights for each primitive. Joint indices are already remapped to bone indices. A mesh's skin is the skin of the first node that uses it.

**Skeleton building.** Joints are sorted by depth so that `parents[i] < i`. A bone's parent is its nearest ancestor node that is also a joint. A joint stored as a `matrix` is decomposed into TRS. A missing `inverseBindMatrices` means identity matrices, as the spec says.

**Names.** Unnamed nodes become `node_<index>`. A repeated name gets `_<index>` appended, so every bone name is unique, as `createSkeleton` requires ([ADR 0005](./0005-skeleton-details.md)).

**Not supported yet:** sparse accessors (they throw a clear error), external image or buffer fetching, morph targets, cameras, materials and textures.

## Consequences

- **Non-joint ancestors are ignored.** A transform on a node above the root joint, such as Blender's "Armature" object, is not part of the skeleton. Assets with a scaled or rotated armature object will look scaled or rotated differently from a full scene-graph renderer.
- **The mesh node's own transform is ignored**, so skinned meshes are expressed in skeleton space.
- Both limitations are listed in [`docs/ideas.md`](../ideas.md) as possible future options.
