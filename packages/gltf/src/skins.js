// @ts-check
import { createSkeleton } from '@marrowjs/core';
import { readAccessor } from './accessors.js';
import { nodeTRS } from './nodes.js';

/** @typedef {ReturnType<typeof import('@marrowjs/core').createSkeleton>} Skeleton */

/**
 * A glTF skin converted to a Marrow skeleton, plus the index maps needed to use it.
 * @typedef {object} SkinInfo
 * @property {string} name
 * @property {Skeleton} skeleton
 * @property {Int16Array} jointToBone Bone index for each entry of the glTF `skin.joints` array.
 *   Vertex `JOINTS_0` values index `skin.joints`, so they must go through this map.
 * @property {Int32Array} boneToNode glTF node index of each bone.
 */

/**
 * Builds a skeleton from a glTF skin. Bones are reordered so parents come first, and each
 * bone's parent is its nearest ancestor node that is also a joint of the skin. Ancestors that
 * are not joints are ignored (see ADR 0007).
 * @param {any} json
 * @param {Uint8Array[]} buffers
 * @param {number} skinIndex
 * @param {string[]} names Unique node names.
 * @param {Int32Array} parents Parent of every node.
 * @returns {SkinInfo}
 */
export function buildSkin(json, buffers, skinIndex, names, parents) {
  const skin = json.skins[skinIndex];
  /** @type {number[]} */
  const joints = skin.joints ?? [];
  if (joints.length === 0) throw new Error(`loadGLTF: skin ${skinIndex} has no joints`);
  const jointSet = new Set(joints);

  /** @param {number} node */
  const jointParent = (node) => {
    let p = parents[node];
    while (p >= 0 && !jointSet.has(p)) p = parents[p];
    return p;
  };
  /** @param {number} node */
  const depth = (node) => {
    let d = 0;
    for (let p = jointParent(node); p >= 0; p = jointParent(p)) d++;
    return d;
  };

  const order = joints.map((node, j) => ({ node, j, depth: depth(node) }));
  order.sort((a, b) => a.depth - b.depth || a.j - b.j);

  const n = joints.length;
  const boneOfNode = new Map(order.map((entry, bone) => [entry.node, bone]));
  const jointToBone = new Int16Array(n);
  const boneToNode = new Int32Array(n);
  const ibm =
    skin.inverseBindMatrices === undefined
      ? undefined
      : readAccessor(json, buffers, skin.inverseBindMatrices);
  const data = {
    names: [],
    parents: new Int16Array(n),
    bindTranslations: new Float32Array(3 * n),
    bindRotations: new Float32Array(4 * n),
    bindScales: new Float32Array(3 * n),
    inverseBind: new Float32Array(16 * n),
  };

  order.forEach(({ node, j }, bone) => {
    jointToBone[j] = bone;
    boneToNode[bone] = node;
    data.names.push(names[node]);
    const parentNode = jointParent(node);
    data.parents[bone] = parentNode < 0 ? -1 : /** @type {number} */ (boneOfNode.get(parentNode));
    const { t, r, s } = nodeTRS(json.nodes[node]);
    data.bindTranslations.set(t, bone * 3);
    data.bindRotations.set(r, bone * 4);
    data.bindScales.set(s, bone * 3);
    if (ibm) data.inverseBind.set(ibm.subarray(j * 16, j * 16 + 16), bone * 16);
    else data.inverseBind.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], bone * 16);
  });

  const name = typeof skin.name === 'string' ? skin.name : `skin_${skinIndex}`;
  return { name, skeleton: createSkeleton(data), jointToBone, boneToNode };
}
