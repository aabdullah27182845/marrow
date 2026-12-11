import { createSkeleton } from '@marrow/core';

// name, parent, bind translation. The figure faces +Z with its left side on +X.
const BONES = [
  ['hips', null, [0, 0.95, 0]],
  ['spine', 'hips', [0, 0.18, 0]],
  ['chest', 'spine', [0, 0.22, 0]],
  ['head', 'chest', [0, 0.24, 0]],
  ['upperArmL', 'chest', [0.2, 0.16, 0]],
  ['forearmL', 'upperArmL', [0, -0.27, 0]],
  ['handL', 'forearmL', [0, -0.25, 0]],
  ['upperArmR', 'chest', [-0.2, 0.16, 0]],
  ['forearmR', 'upperArmR', [0, -0.27, 0]],
  ['handR', 'forearmR', [0, -0.25, 0]],
  ['thighL', 'hips', [0.1, -0.04, 0]],
  ['shinL', 'thighL', [0, -0.43, 0]],
  ['footL', 'shinL', [0, -0.42, 0]],
  ['thighR', 'hips', [-0.1, -0.04, 0]],
  ['shinR', 'thighR', [0, -0.43, 0]],
  ['footR', 'shinR', [0, -0.42, 0]],
];

// One box per bone, from a point to a point in bind-pose world space, with its thickness.
const BOXES = [
  ['hips', [0, 0.88, 0], [0, 1.08, 0], 0.3, 0.18],
  ['spine', [0, 1.1, 0], [0, 1.33, 0], 0.27, 0.16],
  ['chest', [0, 1.33, 0], [0, 1.55, 0], 0.36, 0.2],
  ['head', [0, 1.6, 0.01], [0, 1.84, 0.01], 0.18, 0.2],
  ['upperArmL', [0.22, 1.5, 0], [0.22, 1.25, 0], 0.08, 0.08],
  ['forearmL', [0.22, 1.24, 0], [0.22, 1.01, 0], 0.07, 0.07],
  ['handL', [0.22, 1.0, 0], [0.22, 0.9, 0], 0.06, 0.08],
  ['upperArmR', [-0.22, 1.5, 0], [-0.22, 1.25, 0], 0.08, 0.08],
  ['forearmR', [-0.22, 1.24, 0], [-0.22, 1.01, 0], 0.07, 0.07],
  ['handR', [-0.22, 1.0, 0], [-0.22, 0.9, 0], 0.06, 0.08],
  ['thighL', [0.1, 0.9, 0], [0.1, 0.49, 0], 0.12, 0.12],
  ['shinL', [0.1, 0.48, 0], [0.1, 0.08, 0], 0.09, 0.09],
  ['footL', [0.1, 0.04, -0.05], [0.1, 0.04, 0.17], 0.09, 0.07],
  ['thighR', [-0.1, 0.9, 0], [-0.1, 0.49, 0], 0.12, 0.12],
  ['shinR', [-0.1, 0.48, 0], [-0.1, 0.08, 0], 0.09, 0.09],
  ['footR', [-0.1, 0.04, -0.05], [-0.1, 0.04, 0.17], 0.09, 0.07],
];

/**
 * A procedural blocky biped for the blending demos: 16 bones, one box rigidly skinned to each.
 * Returned in the same shape as `loadGLTF` (without clips), so the rig view can draw it.
 */
export function createBiped() {
  const names = BONES.map(([name]) => name);
  const skeleton = createSkeleton({
    names,
    parents: BONES.map(([, parent]) => (parent === null ? -1 : names.indexOf(parent))),
    bindTranslations: BONES.flatMap(([, , t]) => t),
    bindRotations: BONES.flatMap(() => [0, 0, 0, 1]),
  });

  const positions = [];
  const normals = [];
  const joints = [];
  const indices = [];
  for (const [bone, from, to, width, depth] of BOXES) {
    addBox(
      from,
      to,
      width,
      depth,
      (p, n) => {
        positions.push(...p);
        normals.push(...n);
        joints.push(names.indexOf(bone), 0, 0, 0);
      },
      indices,
      positions.length / 3,
    );
  }
  const count = positions.length / 3;
  const weights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) weights[v * 4] = 1;

  const primitive = {
    mode: 4,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
    joints: new Uint16Array(joints),
    weights,
  };
  return { skeleton, meshes: [{ name: 'Biped', skin: 0, primitives: [primitive] }] };
}

/** Emits the 24 vertices (4 per face, flat normals) and 12 triangles of a box from `a` to `b`. */
function addBox(a, b, width, depth, emit, indices, base) {
  const axis = sub(b, a);
  const length = Math.hypot(...axis);
  const d = axis.map((c) => c / length);
  // `width` runs along X (no box lies along X), `depth` across both.
  const v = normalize(cross(d, [1, 0, 0]));
  const u = cross(v, d);
  const corner = (s, i, j) =>
    a.map((c, k) => c + axis[k] * s + (u[k] * (i * width)) / 2 + (v[k] * (j * depth)) / 2);
  // Each face: its normal, then four corners as [along the axis 0..1, across u, across v].
  const quads = [
    [u, [0, 1, -1], [1, 1, -1], [1, 1, 1], [0, 1, 1]],
    [neg(u), [0, -1, 1], [1, -1, 1], [1, -1, -1], [0, -1, -1]],
    [v, [0, 1, 1], [1, 1, 1], [1, -1, 1], [0, -1, 1]],
    [neg(v), [0, -1, -1], [1, -1, -1], [1, 1, -1], [0, 1, -1]],
    [d, [1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]],
    [neg(d), [0, -1, -1], [0, 1, -1], [0, 1, 1], [0, -1, 1]],
  ];
  let next = base;
  for (const [normal, ...corners] of quads) {
    const p = corners.map(([s, i, j]) => corner(s, i, j));
    // Flip the winding if it does not face along the normal.
    const facing = dot(cross(sub(p[1], p[0]), sub(p[2], p[0])), normal) > 0;
    const order = facing ? [0, 1, 2, 3] : [3, 2, 1, 0];
    for (const k of order) emit(p[k], normal);
    indices.push(next, next + 1, next + 2, next, next + 2, next + 3);
    next += 4;
  }
}

const sub = (a, b) => a.map((c, i) => c - b[i]);
const neg = (a) => a.map((c) => -c);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a) => {
  const l = Math.hypot(...a);
  return a.map((c) => c / l);
};
