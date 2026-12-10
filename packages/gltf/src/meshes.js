// @ts-check
import { readAccessor } from './accessors.js';

/**
 * Vertex data of one mesh primitive. Joint indices are already remapped to bone indices of the
 * mesh's skeleton.
 * @typedef {object} Primitive
 * @property {number} mode glTF draw mode; 4 means triangles.
 * @property {Float32Array} positions
 * @property {Float32Array} [normals]
 * @property {Uint32Array} [indices]
 * @property {Uint16Array} [joints] Four bone indices per vertex.
 * @property {Float32Array} [weights] Four weights per vertex.
 */

/**
 * @typedef {object} Mesh
 * @property {string} name
 * @property {number} skin Index into `skins`/`skeletons`, or `-1` if the mesh is not skinned.
 * @property {Primitive[]} primitives
 */

/**
 * Reads every mesh. A mesh's skin is the skin of the first node that uses it.
 * @param {any} json
 * @param {Uint8Array[]} buffers
 * @param {{ jointToBone: Int16Array }[]} skins
 * @returns {Mesh[]}
 */
export function buildMeshes(json, buffers, skins) {
  const skinOfMesh = new Map();
  for (const node of json.nodes ?? []) {
    if (node.mesh !== undefined && node.skin !== undefined && !skinOfMesh.has(node.mesh)) {
      skinOfMesh.set(node.mesh, node.skin);
    }
  }
  return (json.meshes ?? []).map((mesh, m) => {
    const skin = skinOfMesh.get(m) ?? -1;
    const primitives = mesh.primitives.map((primitive) => {
      const a = primitive.attributes;
      if (a.POSITION === undefined) throw new Error(`loadGLTF: mesh ${m} has no POSITION`);
      /** @type {Primitive} */
      const out = {
        mode: primitive.mode ?? 4,
        positions: /** @type {Float32Array} */ (readAccessor(json, buffers, a.POSITION)),
      };
      if (a.NORMAL !== undefined) {
        out.normals = /** @type {Float32Array} */ (readAccessor(json, buffers, a.NORMAL));
      }
      if (primitive.indices !== undefined) {
        out.indices = /** @type {Uint32Array} */ (
          readAccessor(json, buffers, primitive.indices, Uint32Array)
        );
      }
      if (a.JOINTS_0 !== undefined && a.WEIGHTS_0 !== undefined) {
        const joints = /** @type {Uint16Array} */ (
          readAccessor(json, buffers, a.JOINTS_0, Uint16Array)
        );
        if (skin >= 0) {
          const map = skins[skin].jointToBone;
          for (let i = 0; i < joints.length; i++) joints[i] = map[joints[i]];
        }
        out.joints = joints;
        out.weights = /** @type {Float32Array} */ (readAccessor(json, buffers, a.WEIGHTS_0));
      }
      return out;
    });
    const name = typeof mesh.name === 'string' ? mesh.name : `mesh_${m}`;
    return { name, skin, primitives };
  });
}
