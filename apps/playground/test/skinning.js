/**
 * A reference skinner for the mesh tests; the playground itself skins on the GPU.
 *
 * Linear blend skinning on the CPU. For each vertex, blends up to four skinning matrices
 * (column-major, from `computeSkinMatrices`) by their weights and transforms the bind-pose
 * position. Allocation-free.
 * @param {Float32Array} bindPositions 3 numbers per vertex.
 * @param {Uint16Array} joints 4 bone indices per vertex.
 * @param {Float32Array} weights 4 weights per vertex.
 * @param {Float32Array} skin 16 numbers per bone.
 * @param {Float32Array} out Receives skinned positions, 3 per vertex.
 * @param {number} [w=1] 1 to transform points, 0 to transform directions such as normals.
 * @returns {Float32Array} out
 */
export function skinVertices(bindPositions, joints, weights, skin, out, w = 1) {
  const count = bindPositions.length / 3;
  for (let v = 0; v < count; v++) {
    const x = bindPositions[v * 3];
    const y = bindPositions[v * 3 + 1];
    const z = bindPositions[v * 3 + 2];
    let ox = 0;
    let oy = 0;
    let oz = 0;
    for (let i = 0; i < 4; i++) {
      const weight = weights[v * 4 + i];
      if (weight === 0) continue;
      const m = joints[v * 4 + i] * 16;
      ox += weight * (skin[m] * x + skin[m + 4] * y + skin[m + 8] * z + skin[m + 12] * w);
      oy += weight * (skin[m + 1] * x + skin[m + 5] * y + skin[m + 9] * z + skin[m + 13] * w);
      oz += weight * (skin[m + 2] * x + skin[m + 6] * y + skin[m + 10] * z + skin[m + 14] * w);
    }
    out[v * 3] = ox;
    out[v * 3 + 1] = oy;
    out[v * 3 + 2] = oz;
  }
  return out;
}
