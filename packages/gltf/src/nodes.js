// @ts-check
import { mat4 } from '@marrowjs/core';

/**
 * Unique, non-empty name for every node. Unnamed nodes become `node_<index>`; repeated names
 * get `_<index>` appended.
 * @param {any[]} nodes
 * @returns {string[]}
 */
export function nodeNames(nodes) {
  const used = new Set();
  return nodes.map((node, i) => {
    let name = typeof node.name === 'string' && node.name !== '' ? node.name : `node_${i}`;
    if (used.has(name)) name = `${name}_${i}`;
    while (used.has(name)) name = `${name}_`;
    used.add(name);
    return name;
  });
}

/**
 * Parent node index of every node, or `-1` for scene roots.
 * @param {any[]} nodes
 * @returns {Int32Array}
 */
export function nodeParents(nodes) {
  const parents = new Int32Array(nodes.length).fill(-1);
  nodes.forEach((node, i) => {
    for (const child of node.children ?? []) {
      if (parents[child] !== -1) throw new Error(`loadGLTF: node ${child} has two parents`);
      parents[child] = i;
    }
  });
  return parents;
}

/**
 * Local transform of a node as translation, rotation and scale, decomposing `matrix` if set.
 * @param {any} node
 * @returns {{ t: number[], r: number[], s: number[] }}
 */
export function nodeTRS(node) {
  if (node.matrix) {
    const t = [0, 0, 0];
    const r = [0, 0, 0, 1];
    const s = [1, 1, 1];
    mat4.decompose(t, r, s, node.matrix);
    return { t, r, s };
  }
  return {
    t: node.translation ?? [0, 0, 0],
    r: node.rotation ?? [0, 0, 0, 1],
    s: node.scale ?? [1, 1, 1],
  };
}
