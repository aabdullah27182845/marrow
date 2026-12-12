/** Emits the 24 vertices (4 per face, flat normals) and 12 triangles of a box from `a` to `b`. */
export function addBox(a, b, width, depth, emit, indices, base) {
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
