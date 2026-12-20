// @ts-check
import { buildClip } from './animations.js';
import { parseInput, resolveBuffers } from './input.js';
import { buildMeshes } from './meshes.js';
import { nodeNames, nodeParents } from './nodes.js';
import { buildSkin } from './skins.js';

/**
 * @typedef {object} GLTFResult
 * @property {import('./skins.js').Skeleton[]} skeletons One skeleton per glTF skin.
 * @property {ReturnType<typeof import('@marrowjs/anim').createClip>[]} clips One clip per glTF animation.
 * @property {import('./meshes.js').Mesh[]} meshes Vertex data with joints remapped to bones.
 * @property {import('./skins.js').SkinInfo[]} skins Skeletons with their joint and node maps,
 *   in the same order as `skeletons`.
 */

/**
 * Loads skins, animations and mesh data from a glTF 2.0 asset. Synchronous and dependency-free.
 * Supports `.glb` files and `.gltf` JSON with embedded data URIs. External buffer files can be
 * supplied as `{ json, buffers }`.
 * @param {import('./input.js').GLTFInput} input
 * @returns {GLTFResult}
 */
export function loadGLTF(input) {
  const parsed = parseInput(input);
  const { json } = parsed;
  const buffers = resolveBuffers(parsed);
  const nodes = json.nodes ?? [];
  const names = nodeNames(nodes);
  const parents = nodeParents(nodes);

  const skins = (json.skins ?? []).map((_, i) => buildSkin(json, buffers, i, names, parents));
  const clips = (json.animations ?? []).map((_, i) => buildClip(json, buffers, i, names));
  const meshes = buildMeshes(json, buffers, skins);

  return { skeletons: skins.map((skin) => skin.skeleton), clips, meshes, skins };
}
