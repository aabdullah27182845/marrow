import { describe, expect, it } from 'vitest';
import { computeWorld, createPose } from '@marrowjs/core';
import { createBiped } from '../src/biped.js';
import { createBipedClips } from '../src/biped-clips.js';
import { TARGET_OPTIONS, createRetargetDemo } from '../src/retarget-demo.js';

function setup() {
  const source = createBiped().skeleton;
  const target = createBiped(TARGET_OPTIONS).skeleton;
  const sourcePose = createPose(source);
  const targetPose = createPose(target);
  const demo = createRetargetDemo(source, target, createBipedClips(), sourcePose, targetPose);
  const world = (skeleton, pose) => {
    const out = new Float32Array(16 * skeleton.boneCount);
    computeWorld(skeleton, pose, out);
    return out;
  };
  return { source, target, sourcePose, targetPose, demo, world };
}

/** Unit direction from bone `a`'s joint to bone `b`'s joint. */
function direction(world, a, b) {
  const d = [12, 13, 14].map((k) => world[b * 16 + k] - world[a * 16 + k]);
  const length = Math.hypot(...d);
  return d.map((c) => c / length);
}

const LIMBS = [
  ['thighL', 'shinL', 'LeftUpLeg', 'LeftLeg'],
  ['shinR', 'footR', 'RightLeg', 'RightFoot'],
  ['upperArmL', 'forearmL', 'LeftArm', 'LeftForeArm'],
  ['forearmR', 'handR', 'RightForeArm', 'RightHand'],
  ['spine', 'chest', 'Spine', 'Spine1'],
];

describe('createRetargetDemo', () => {
  it('matches every bone of the source to the Mixamo-named target', () => {
    const { demo } = setup();
    expect(Object.keys(demo.boneMap)).toHaveLength(16);
    expect(demo.boneMap.upperArmL).toBe('mixamorig:LeftArm');
    expect(demo.boneMap.chest).toBe('mixamorig:Spine1');
  });

  it('gives the target the same limb directions, with the hips scaled to its legs', () => {
    const { source, target, sourcePose, targetPose, demo, world } = setup();
    const settings = { clip: 'walk', naive: false, speed: 1 };
    for (const dt of [0.13, 0.21, 0.34]) {
      demo.update(settings, dt);
      const ws = world(source, sourcePose);
      const wt = world(target, targetPose);
      for (const [a, b, ta, tb] of LIMBS) {
        const want = direction(ws, source.indexOf(a), source.indexOf(b));
        const got = direction(
          wt,
          target.indexOf(`mixamorig:${ta}`),
          target.indexOf(`mixamorig:${tb}`),
        );
        got.forEach((c, k) => expect(c).toBeCloseTo(want[k], 5));
      }
      const legRatio = target.bindTranslations[1] / source.bindTranslations[1];
      expect(wt[13]).toBeCloseTo(ws[13] * legRatio, 5);
    }
  });

  it('copies local values straight across in naive mode, bending the target wrongly', () => {
    const { source, target, sourcePose, targetPose, demo, world } = setup();
    demo.update({ clip: 'walk', naive: true, speed: 1 }, 0.3);
    const thigh = target.indexOf('mixamorig:LeftUpLeg') * 4;
    expect(Array.from(targetPose.rotations.subarray(thigh, thigh + 4))).toEqual(
      Array.from(
        sourcePose.rotations.subarray(
          source.indexOf('thighL') * 4,
          source.indexOf('thighL') * 4 + 4,
        ),
      ),
    );
    expect(targetPose.translations[1]).toBe(sourcePose.translations[1]);
    const ws = world(source, sourcePose);
    const wt = world(target, targetPose);
    const want = direction(ws, source.indexOf('thighL'), source.indexOf('shinL'));
    const got = direction(
      wt,
      target.indexOf('mixamorig:LeftUpLeg'),
      target.indexOf('mixamorig:LeftLeg'),
    );
    const dot = want.reduce((sum, c, k) => sum + c * got[k], 0);
    expect(dot).toBeLessThan(0.9);
  });

  it('holds the bind pose for an unknown clip', () => {
    const { target, targetPose, demo } = setup();
    demo.update({ clip: 'missing', naive: false, speed: 1 }, 0.5);
    Array.from(targetPose.rotations).forEach((c, i) =>
      expect(c).toBeCloseTo(target.bindRotations[i], 6),
    );
  });
});
