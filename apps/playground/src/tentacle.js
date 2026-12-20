import { createSkeleton } from '@marrowjs/core';

/**
 * A procedural tentacle for the IK demo: a straight chain of `joints` bones rising along +Y from
 * the origin, wrapped in a tapering tube that is skinned to it. Returned in the same shape as
 * `loadGLTF`, so the clip viewer's rig view can draw it.
 * @param {{ joints?: number, segment?: number, sides?: number, ringsPerSegment?: number }} [options]
 */
export function createTentacle({
  joints = 9,
  segment = 0.3,
  sides = 16,
  ringsPerSegment = 6,
} = {}) {
  const names = Array.from({ length: joints }, (_, i) => `Segment${i}`);
  const skeleton = createSkeleton({
    names,
    parents: names.map((_, i) => i - 1),
    bindTranslations: names.flatMap((_, i) => [0, i === 0 ? 0 : segment, 0]),
    bindRotations: names.flatMap(() => [0, 0, 0, 1]),
  });

  const length = (joints - 1) * segment;
  const rings = (joints - 1) * ringsPerSegment + 1;
  const count = rings * sides + 1;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const jointIndices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);

  for (let r = 0; r < rings; r++) {
    const h = (r / (rings - 1)) * length;
    const radius = 0.03 + 0.11 * (1 - h / length);
    // Blend between the bones that start at the joints below and above this ring.
    const k = Math.min(Math.floor(h / segment), joints - 1);
    const f = k === joints - 1 ? 0 : h / segment - k;
    for (let s = 0; s < sides; s++) {
      const v = r * sides + s;
      const a = (s / sides) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      positions.set([nx * radius, h, nz * radius], v * 3);
      normals.set([nx, 0, nz], v * 3);
      jointIndices.set([k, Math.min(k + 1, joints - 1), 0, 0], v * 4);
      weights.set([1 - f, f, 0, 0], v * 4);
    }
  }
  const tip = count - 1;
  positions.set([0, length + 0.08, 0], tip * 3);
  normals.set([0, 1, 0], tip * 3);
  jointIndices.set([joints - 1, 0, 0, 0], tip * 4);
  weights.set([1, 0, 0, 0], tip * 4);

  const indices = [];
  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * sides + s;
      const b = r * sides + ((s + 1) % sides);
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const top = (rings - 1) * sides;
  for (let s = 0; s < sides; s++) indices.push(top + s, tip, top + ((s + 1) % sides));

  const primitive = {
    mode: 4,
    positions,
    normals,
    indices: new Uint16Array(indices),
    joints: jointIndices,
    weights,
  };
  return {
    skeletons: [skeleton],
    meshes: [{ name: 'Tentacle', skin: 0, primitives: [primitive] }],
    clips: [],
    length,
  };
}
