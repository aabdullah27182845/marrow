import { createClip } from '@marrowjs/anim';

const DEG = Math.PI / 180;
const KEYS = 24;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];

/**
 * Procedural clips for the biped from `createBiped`: an idle, a walk and a run cycle that loop,
 * and a one-shot wave. Each is keyed from a function of the phase (0 to 1 over the clip).
 * Leg and arm angles are about X, where positive swings a limb backwards; the figure faces +Z.
 */
export function createBipedClips() {
  return {
    idle: keyed('Idle', 2.4, (p) => {
      const breath = Math.sin(p * 2 * Math.PI);
      return {
        hipsY: 0.95 - 0.004 * (1 + breath),
        spine: [[X, 2 * DEG * breath]],
        head: [
          [X, -2 * DEG * breath],
          [Y, 4 * DEG * Math.sin(p * 2 * Math.PI)],
        ],
        upperArmL: [[Z, 6 * DEG + DEG * breath]],
        upperArmR: [[Z, -6 * DEG - DEG * breath]],
        forearmL: [[X, -8 * DEG]],
        forearmR: [[X, -8 * DEG]],
        shinL: [[X, 2 * DEG]],
        shinR: [[X, 2 * DEG]],
      };
    }),
    walk: keyed('Walk', 1.0, (p) =>
      gait(p, { stride: 26, knee: 45, arm: 22, elbow: 15, lean: 3, bob: 0.03 }),
    ),
    run: keyed('Run', 0.66, (p) =>
      gait(p, { stride: 48, knee: 95, arm: 45, elbow: 85, lean: 12, bob: 0.07 }),
    ),
    wave: keyed('Wave', 2.0, (p) => {
      const up = smoothstep(0, 0.2, p) * (1 - smoothstep(0.8, 1, p));
      return {
        hipsY: 0.95,
        chest: [[Z, 3 * DEG * up]],
        head: [[Z, 6 * DEG * up]],
        upperArmL: [[Z, 6 * DEG]],
        upperArmR: [[Z, -(6 + 150 * up) * DEG]],
        forearmR: [
          [Z, -25 * DEG * up * Math.sin(p * 6 * 2 * Math.PI)],
          [X, -20 * DEG * up],
        ],
      };
    }),
  };
}

/** A walk or run cycle: legs swing opposite each other, arms opposite the legs. */
function gait(p, { stride, knee, arm, elbow, lean, bob }) {
  const s = Math.sin(p * 2 * Math.PI);
  const c = Math.cos(p * 2 * Math.PI);
  // The knee bends most while the leg swings forward, just after it pushes off. The left leg
  // swings forward from phase 0.75 (fully back) to 1.25 (fully forward).
  const kneeL = knee * Math.max(0, -Math.sin(p * 2 * Math.PI - 0.6)) + 4;
  const kneeR = knee * Math.max(0, Math.sin(p * 2 * Math.PI - 0.6)) + 4;
  return {
    hipsY: 0.95 - bob + bob * Math.abs(c),
    spine: [
      [X, lean * DEG],
      [Y, 4 * DEG * s],
    ],
    chest: [[Y, 6 * DEG * s]],
    head: [
      [X, -lean * DEG],
      [Y, -8 * DEG * s],
    ],
    thighL: [[X, -stride * DEG * s]],
    thighR: [[X, stride * DEG * s]],
    shinL: [[X, kneeL * DEG]],
    shinR: [[X, kneeR * DEG]],
    footL: [[X, -0.3 * kneeL * DEG + 0.3 * stride * DEG * s]],
    footR: [[X, -0.3 * kneeR * DEG - 0.3 * stride * DEG * s]],
    upperArmL: [
      [X, arm * DEG * s],
      [Z, 6 * DEG],
    ],
    upperArmR: [
      [X, -arm * DEG * s],
      [Z, -6 * DEG],
    ],
    forearmL: [[X, -elbow * DEG]],
    forearmR: [[X, -elbow * DEG]],
  };
}

/**
 * Keys a clip from `pose(phase)`, which returns the hips height and, per bone, a list of
 * [axis, angle] rotations applied in order.
 */
function keyed(name, duration, pose) {
  const times = Array.from({ length: KEYS + 1 }, (_, k) => (k / KEYS) * duration);
  const frames = times.map((t) => pose(t / duration));
  const bones = Object.keys(frames[0]).filter((key) => key !== 'hipsY');
  return createClip({
    name,
    tracks: [
      {
        bone: 'hips',
        path: 'translation',
        times,
        values: frames.flatMap((f) => [0, f.hipsY, 0]),
      },
      ...bones.map((bone) => ({
        bone,
        path: 'rotation',
        times,
        values: frames.flatMap((f) => compose(f[bone])),
      })),
    ],
  });
}

/** Multiplies axis-angle rotations in order into one quaternion `[x, y, z, w]`. */
function compose(rotations) {
  let q = [0, 0, 0, 1];
  for (const [axis, angle] of rotations) {
    const s = Math.sin(angle / 2);
    const r = [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
    q = [
      q[3] * r[0] + q[0] * r[3] + q[1] * r[2] - q[2] * r[1],
      q[3] * r[1] - q[0] * r[2] + q[1] * r[3] + q[2] * r[0],
      q[3] * r[2] + q[0] * r[1] - q[1] * r[0] + q[2] * r[3],
      q[3] * r[3] - q[0] * r[0] - q[1] * r[1] - q[2] * r[2],
    ];
  }
  return q;
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
