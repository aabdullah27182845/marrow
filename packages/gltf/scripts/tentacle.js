// Procedurally builds the "tentacle" test asset: a tapered tube skinned to a four-joint chain,
// with two animations. It deliberately exercises the loader's trickier paths: skin joints listed
// out of order, an unanimated end joint stored as a matrix (glTF forbids animating matrix nodes),
// a non-joint parent node, interleaved vertex data, all three interpolation modes, and a
// normalised-short rotation track.

import { BinWriter } from './gltf-writer.js';

const RINGS = 13;
const SIDES = 8;
const RING_STEP = 0.25;
const FLOAT = 5126;
const UBYTE = 5121;
const SHORT = 5122;
const USHORT = 5123;

const zRot = (a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
const xRot = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];

function buildGeometry() {
  const count = RINGS * SIDES;
  const interleaved = new Float32Array(count * 6);
  const joints = new Uint8Array(count * 4);
  const weights = new Float32Array(count * 4);
  // Skin joint order is [Tip, Root, TipEnd, Mid]. TipEnd carries no weight.
  const ROOT = 1;
  const MID = 3;
  const TIP = 0;
  const ramp = (y, joint) => Math.min(1, Math.max(0, (y - (joint - 0.25)) / 0.5));
  for (let r = 0; r < RINGS; r++) {
    const y = r * RING_STEP;
    const radius = 0.3 - 0.07 * y;
    for (let s = 0; s < SIDES; s++) {
      const v = r * SIDES + s;
      const angle = (s / SIDES) * Math.PI * 2;
      const c = Math.cos(angle);
      const sn = Math.sin(angle);
      interleaved.set([radius * c, y, radius * sn, c, 0, sn], v * 6);
      const toMid = ramp(y, 1);
      const toTip = ramp(y, 2);
      const weight = [1 - toMid, toMid - toTip, toTip, 0];
      // Slots with zero weight point at joint 0, as the glTF validator expects.
      joints.set(
        [ROOT, MID, TIP, 0].map((j, slot) => (weight[slot] > 0 ? j : 0)),
        v * 4,
      );
      weights.set(weight, v * 4);
    }
  }
  const indices = [];
  for (let r = 0; r < RINGS - 1; r++) {
    for (let s = 0; s < SIDES; s++) {
      const a = r * SIDES + s;
      const b = r * SIDES + ((s + 1) % SIDES);
      const c = a + SIDES;
      const d = b + SIDES;
      indices.push(a, c, b, b, c, d);
    }
  }
  return { count, interleaved, joints, weights, indices: Uint16Array.from(indices) };
}

/** Builds the asset. Returns the glTF JSON, its binary buffer and the source arrays. */
export function buildTentacle() {
  const json = {
    asset: { version: '2.0', generator: 'marrow fixture script' },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [
      { name: 'Tentacle', mesh: 0, skin: 0 },
      { name: 'Armature', children: [2] },
      { name: 'Root', children: [3] },
      { name: 'Mid', translation: [0, 1, 0], children: [4] },
      { name: 'Tip', translation: [0, 1, 0], children: [5] },
      { name: 'TipEnd', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1] },
    ],
    meshes: [],
    skins: [],
    animations: [],
    buffers: [],
    bufferViews: [],
    accessors: [],
  };
  const w = new BinWriter(json);
  const geo = buildGeometry();

  const vertexView = w.view(geo.interleaved, { byteStride: 24, target: 34962 });
  const position = w.accessor(vertexView, FLOAT, 'VEC3', geo.count, {
    min: [-0.3, 0, -0.3],
    max: [0.3, (RINGS - 1) * RING_STEP, 0.3],
  });
  const normal = w.accessor(vertexView, FLOAT, 'VEC3', geo.count, { byteOffset: 12 });
  const jointsAcc = w.accessor(w.view(geo.joints, { target: 34962 }), UBYTE, 'VEC4', geo.count);
  const weightsAcc = w.accessor(w.view(geo.weights, { target: 34962 }), FLOAT, 'VEC4', geo.count);
  const indexAcc = w.accessor(
    w.view(geo.indices, { target: 34963 }),
    USHORT,
    'SCALAR',
    geo.indices.length,
  );
  json.meshes.push({
    name: 'TentacleMesh',
    primitives: [
      {
        attributes: {
          POSITION: position,
          NORMAL: normal,
          JOINTS_0: jointsAcc,
          WEIGHTS_0: weightsAcc,
        },
        indices: indexAcc,
      },
    ],
  });

  // Inverse bind matrices in skin joint order [Tip, Root, TipEnd, Mid]: each undoes the joint's
  // rest height of 2, 0, 3 and 1 metres.
  const ibm = new Float32Array(
    [2, 0, 3, 1].flatMap((height) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -height, 0, 1]),
  );
  const ibmAcc = w.accessor(w.view(ibm), FLOAT, 'MAT4', 4);
  json.skins.push({
    name: 'TentacleRig',
    joints: [4, 2, 5, 3],
    inverseBindMatrices: ibmAcc,
    skeleton: 2,
  });

  const tracks = [];
  const timeAccessors = new Map();
  const times = (list) => {
    const key = list.join(',');
    if (!timeAccessors.has(key)) {
      const data = Float32Array.from(list);
      const acc = w.accessor(w.view(data), FLOAT, 'SCALAR', data.length, {
        min: [data[0]],
        max: [data[data.length - 1]],
      });
      timeAccessors.set(key, acc);
    }
    return timeAccessors.get(key);
  };
  const addAnimation = (name, channels) => {
    const animation = { name, samplers: [], channels: [] };
    for (const ch of channels) {
      const values = ch.short
        ? Int16Array.from(ch.values, (v) => Math.round(v * 32767))
        : Float32Array.from(ch.values);
      const stride = ch.path === 'rotation' ? 4 : 3;
      const output = w.accessor(
        w.view(values),
        ch.short ? SHORT : FLOAT,
        stride === 4 ? 'VEC4' : 'VEC3',
        values.length / stride,
        ch.short ? { normalized: true } : {},
      );
      const sampler =
        animation.samplers.push({
          input: times(ch.times),
          output,
          interpolation: ch.interpolation,
        }) - 1;
      animation.channels.push({ sampler, target: { node: ch.node, path: ch.path } });
      tracks.push({ animation: name, ...ch, values });
    }
    json.animations.push(animation);
  };

  const waveTimes = [0, 0.5, 1, 1.5, 2];
  const wave = (amp) => waveTimes.map((t) => amp * Math.sin(Math.PI * t));
  const waveSlope = (amp) => waveTimes.map((t) => amp * Math.PI * Math.cos(Math.PI * t));
  const cubicRotation = (angles, slopes, rot) =>
    angles.flatMap((a, k) => {
      const q = rot(a);
      const dq = [0, 0, 0, 0];
      // d/dt of the quaternion for a rotation angle a(t) about a fixed axis.
      const half = slopes[k] / 2;
      const axisIndex = rot === zRot ? 2 : 0;
      dq[axisIndex] = Math.cos(a / 2) * half;
      dq[3] = -Math.sin(a / 2) * half;
      return [...dq, ...q, ...dq];
    });

  addAnimation('Wave', [
    {
      node: 2,
      path: 'rotation',
      interpolation: 'LINEAR',
      times: waveTimes,
      values: wave(0.35).flatMap(zRot),
    },
    {
      node: 3,
      path: 'rotation',
      interpolation: 'CUBICSPLINE',
      times: waveTimes,
      values: cubicRotation(wave(0.6), waveSlope(0.6), zRot),
    },
    {
      node: 4,
      path: 'rotation',
      interpolation: 'LINEAR',
      times: waveTimes,
      values: wave(0.8).flatMap(zRot),
      short: true,
    },
    {
      node: 2,
      path: 'translation',
      interpolation: 'STEP',
      times: [0, 1],
      values: [0, 0, 0, 0, 0.05, 0],
    },
    {
      node: 3,
      path: 'scale',
      interpolation: 'LINEAR',
      times: [0, 1, 2],
      values: [1, 1, 1, 1.15, 1, 1.15, 1, 1, 1],
    },
  ]);

  const curlTimes = [0, 1.5, 3];
  const curl = (amp) => [0, amp, 0];
  addAnimation(
    'Curl',
    [
      [2, 0.5],
      [3, 0.9],
      [4, 1.2],
    ].map(([node, amp]) => ({
      node,
      path: 'rotation',
      interpolation: 'CUBICSPLINE',
      times: curlTimes,
      values: cubicRotation(curl(amp), [0, 0, 0], xRot),
    })),
  );

  const bin = w.bytes();
  json.buffers.push({ byteLength: bin.byteLength });
  return { json, bin, source: { ...geo, ibm, tracks } };
}
