import { createSkeleton, quat } from '@marrowjs/core';
import { addBox } from './box.js';

// name, parent, Mixamo name. The figure faces +Z with its left side on +X.
const BONES = [
  ['hips', null, 'Hips'],
  ['spine', 'hips', 'Spine'],
  ['chest', 'spine', 'Spine1'],
  ['head', 'chest', 'Head'],
  ['upperArmL', 'chest', 'LeftArm'],
  ['forearmL', 'upperArmL', 'LeftForeArm'],
  ['handL', 'forearmL', 'LeftHand'],
  ['upperArmR', 'chest', 'RightArm'],
  ['forearmR', 'upperArmR', 'RightForeArm'],
  ['handR', 'forearmR', 'RightHand'],
  ['thighL', 'hips', 'LeftUpLeg'],
  ['shinL', 'thighL', 'LeftLeg'],
  ['footL', 'shinL', 'LeftFoot'],
  ['thighR', 'hips', 'RightUpLeg'],
  ['shinR', 'thighR', 'RightLeg'],
  ['footR', 'shinR', 'RightFoot'],
];
const KEYS = BONES.map(([name]) => name);
const PARENT = BONES.map(([, parent]) => (parent === null ? -1 : KEYS.indexOf(parent)));

/** Where each bone's local +Y points when `alongBones` is set: toward a child, or a direction. */
const AIM = {
  hips: 'spine',
  spine: 'chest',
  chest: 'head',
  head: [0, 1, 0],
  upperArm: 'forearm',
  forearm: 'hand',
  hand: [0, -1, 0],
  thigh: 'shin',
  shin: 'foot',
  foot: [0, 0, 1],
};

/**
 * @typedef {object} BipedOptions
 * @property {{ leg?: number, torso?: number, arm?: number, shoulders?: number, bulk?: number }} [proportions]
 *   Multipliers for leg, torso and arm length, shoulder width and limb thickness (default 1).
 * @property {'marrow' | 'mixamo'} [naming] `upperArmL`-style names, or Mixamo's
 *   `mixamorig:LeftArm` style.
 * @property {boolean} [alongBones] Give every bone a rest rotation that points its local +Y
 *   along the bone, as many exported rigs do. Otherwise every rest rotation is the identity.
 */

/**
 * A procedural blocky biped: 16 bones, one box rigidly skinned to each, standing on the ground
 * with arms hanging down. Returned in the same shape as `loadGLTF` (without clips), so the rig
 * view can draw it. The playground's clips are authored for the default options.
 * @param {BipedOptions} [options]
 */
export function createBiped({ proportions = {}, naming = 'marrow', alongBones = false } = {}) {
  const { leg = 1, torso = 1, arm = 1, shoulders = 1, bulk = 1 } = proportions;
  const offset = (key) => {
    const x = key.endsWith('R') ? -1 : 1;
    const part = key.replace(/[LR]$/, '');
    const table = {
      hips: [0, 0.1 + 0.85 * leg, 0],
      spine: [0, 0.18 * torso, 0],
      chest: [0, 0.22 * torso, 0],
      head: [0, 0.24 * torso, 0],
      upperArm: [0.2 * shoulders * x, 0.16 * torso, 0],
      forearm: [0, -0.27 * arm, 0],
      hand: [0, -0.25 * arm, 0],
      thigh: [0.1 * x, -0.04, 0],
      shin: [0, -0.43 * leg, 0],
      foot: [0, -0.42 * leg, 0],
    };
    return table[part];
  };
  /** @type {number[][]} Bind-pose joint positions in world space. */
  const at = [];
  KEYS.forEach((key, i) => {
    const base = PARENT[i] < 0 ? [0, 0, 0] : at[PARENT[i]];
    at.push(base.map((c, k) => c + offset(key)[k]));
  });

  const rest = KEYS.map((key, i) => (alongBones ? aim(key, i, at) : [0, 0, 0, 1]));
  const bindTranslations = [];
  const bindRotations = [];
  KEYS.forEach((_, i) => {
    const p = PARENT[i];
    const inverse = quat.invert([0, 0, 0, 1], p < 0 ? [0, 0, 0, 1] : rest[p]);
    const delta = p < 0 ? at[i] : at[i].map((c, k) => c - at[p][k]);
    bindTranslations.push(...quat.rotateVec3([0, 0, 0], inverse, delta));
    bindRotations.push(...quat.multiply([0, 0, 0, 1], inverse, rest[i]));
  });
  const skeleton = createSkeleton({
    names: BONES.map(([key, , mixamo]) => (naming === 'mixamo' ? `mixamorig:${mixamo}` : key)),
    parents: PARENT,
    bindTranslations,
    bindRotations,
  });
  const primitive = bodyMesh(at, { bulk, torso, arm });
  return { skeleton, meshes: [{ name: 'Biped', skin: 0, primitives: [primitive] }] };
}

/** The world rest rotation that points bone `i`'s local +Y along `AIM`. */
function aim(key, i, at) {
  const side = key.match(/[LR]$/)?.[0] ?? '';
  const target = AIM[key.replace(/[LR]$/, '')];
  const d = Array.isArray(target)
    ? target
    : at[KEYS.indexOf(target + side)].map((c, k) => c - at[i][k]);
  const length = Math.hypot(...d);
  return quat.fromUnitVectors(
    [0, 0, 0, 1],
    [0, 1, 0],
    d.map((c) => c / length),
  );
}

/** One box per bone, between two points near its joints in bind-pose world space. */
function bodyMesh(at, { bulk, torso, arm }) {
  const near = (key, dy, dx = 0, dz = 0) => {
    const [x, y, z] = at[KEYS.indexOf(key)];
    return [x + dx, y + dy, z + dz];
  };
  const boxes = [
    ['hips', near('hips', -0.07), near('spine', -0.05), 0.3, 0.18],
    ['spine', near('spine', -0.03), near('chest', -0.02), 0.27, 0.16],
    ['chest', near('chest', -0.02), near('head', -0.04), 0.36, 0.2],
    ['head', near('head', 0.01, 0, 0.01), near('head', 0.01 + 0.24 * torso, 0, 0.01), 0.18, 0.2],
  ];
  for (const [s, x] of [
    ['L', 0.02],
    ['R', -0.02],
  ]) {
    boxes.push(
      [`upperArm${s}`, near(`upperArm${s}`, -0.01, x), near(`forearm${s}`, 0.01, x), 0.08, 0.08],
      [`forearm${s}`, near(`forearm${s}`, 0, x), near(`hand${s}`, 0.02, x), 0.07, 0.07],
      [`hand${s}`, near(`hand${s}`, 0.01, x), near(`hand${s}`, 0.01 - 0.1 * arm, x), 0.06, 0.08],
      [`thigh${s}`, near(`thigh${s}`, -0.01), near(`shin${s}`, 0.01), 0.12, 0.12],
      [`shin${s}`, near(`shin${s}`, 0), near(`foot${s}`, 0.02), 0.09, 0.09],
      [`foot${s}`, near(`foot${s}`, -0.02, 0, -0.05), near(`foot${s}`, -0.02, 0, 0.17), 0.09, 0.07],
    );
  }

  const positions = [];
  const normals = [];
  const joints = [];
  const indices = [];
  for (const [key, from, to, width, depth] of boxes) {
    const emit = (p, n) => {
      positions.push(...p);
      normals.push(...n);
      joints.push(KEYS.indexOf(key), 0, 0, 0);
    };
    addBox(from, to, width * bulk, depth * bulk, emit, indices, positions.length / 3);
  }
  const count = positions.length / 3;
  const weights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) weights[v * 4] = 1;
  return {
    mode: 4,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
    joints: new Uint16Array(joints),
    weights,
  };
}
