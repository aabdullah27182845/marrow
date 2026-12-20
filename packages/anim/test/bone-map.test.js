import { describe, expect, it } from 'vitest';
import { autoBoneMap, canonicalBone } from '@marrowjs/anim';

/** A skeleton-like object from [name, parent name] pairs. */
function rig(bones) {
  const names = bones.map(([n]) => n);
  return {
    boneCount: names.length,
    names,
    parents: bones.map(([, p]) => (p === null ? -1 : names.indexOf(p))),
  };
}

const MIXAMO = rig([
  ['mixamorig:Hips', null],
  ['mixamorig:Spine', 'mixamorig:Hips'],
  ['mixamorig:Spine1', 'mixamorig:Spine'],
  ['mixamorig:Spine2', 'mixamorig:Spine1'],
  ['mixamorig:Neck', 'mixamorig:Spine2'],
  ['mixamorig:Head', 'mixamorig:Neck'],
  ['mixamorig:HeadTop_End', 'mixamorig:Head'],
  ['mixamorig:LeftShoulder', 'mixamorig:Spine2'],
  ['mixamorig:LeftArm', 'mixamorig:LeftShoulder'],
  ['mixamorig:LeftForeArm', 'mixamorig:LeftArm'],
  ['mixamorig:LeftHand', 'mixamorig:LeftForeArm'],
  ['mixamorig:LeftHandIndex1', 'mixamorig:LeftHand'],
  ['mixamorig:RightArm', 'mixamorig:Spine2'],
  ['mixamorig:LeftUpLeg', 'mixamorig:Hips'],
  ['mixamorig:LeftLeg', 'mixamorig:LeftUpLeg'],
  ['mixamorig:LeftFoot', 'mixamorig:LeftLeg'],
  ['mixamorig:LeftToeBase', 'mixamorig:LeftFoot'],
]);

const UNREAL = rig([
  ['root', null],
  ['pelvis', 'root'],
  ['spine_01', 'pelvis'],
  ['spine_02', 'spine_01'],
  ['spine_03', 'spine_02'],
  ['neck_01', 'spine_03'],
  ['head', 'neck_01'],
  ['clavicle_l', 'spine_03'],
  ['upperarm_l', 'clavicle_l'],
  ['lowerarm_l', 'upperarm_l'],
  ['hand_l', 'lowerarm_l'],
  ['index_01_l', 'hand_l'],
  ['upperarm_r', 'spine_03'],
  ['thigh_l', 'pelvis'],
  ['calf_l', 'thigh_l'],
  ['foot_l', 'calf_l'],
  ['ball_l', 'foot_l'],
]);

describe('canonicalBone', () => {
  it.each([
    ['mixamorig:LeftUpLeg', 'left.thigh'],
    ['mixamorig1:RightForeArm', 'right.forearm'],
    ['upperarm_l', 'left.upperarm'],
    ['DEF-upper_arm.L.001', 'left.upperarm'],
    ['Bip01 R Calf', 'right.shin'],
    ['upperArmL', 'left.upperarm'],
    ['shinR', 'right.shin'],
    ['LowerLeg.R', 'right.shin'],
    ['LeftHandIndex2', 'left.index.2'],
    ['thumb_03_r', 'right.thumb.3'],
    ['Pelvis', 'hips'],
    ['neck_01', 'neck'],
    ['Spine2', 'spine'],
    ['UpperChest', 'spine'],
    ['ball_l', 'left.toe'],
    ['root', null],
    ['Armature', null],
    ['', null],
  ])('%s is %s', (name, expected) => {
    expect(canonicalBone(name)).toBe(expected);
  });
});

describe('autoBoneMap', () => {
  it('maps Mixamo names to Unreal names', () => {
    expect(autoBoneMap(MIXAMO, UNREAL)).toEqual({
      'mixamorig:Hips': 'pelvis',
      'mixamorig:Spine': 'spine_01',
      'mixamorig:Spine1': 'spine_02',
      'mixamorig:Spine2': 'spine_03',
      'mixamorig:Neck': 'neck_01',
      'mixamorig:Head': 'head',
      'mixamorig:LeftShoulder': 'clavicle_l',
      'mixamorig:LeftArm': 'upperarm_l',
      'mixamorig:LeftForeArm': 'lowerarm_l',
      'mixamorig:LeftHand': 'hand_l',
      'mixamorig:LeftHandIndex1': 'index_01_l',
      'mixamorig:RightArm': 'upperarm_r',
      'mixamorig:LeftUpLeg': 'thigh_l',
      'mixamorig:LeftLeg': 'calf_l',
      'mixamorig:LeftFoot': 'foot_l',
      'mixamorig:LeftToeBase': 'ball_l',
    });
  });

  it('spreads spine chains of different lengths from the hips up', () => {
    const short = rig([
      ['hips', null],
      ['spine', 'hips'],
      ['chest', 'spine'],
    ]);
    expect(autoBoneMap(short, MIXAMO)).toEqual({
      hips: 'mixamorig:Hips',
      spine: 'mixamorig:Spine',
      chest: 'mixamorig:Spine2',
    });
    expect(autoBoneMap(MIXAMO, short)).toEqual({
      'mixamorig:Hips': 'hips',
      'mixamorig:Spine': 'spine',
      'mixamorig:Spine2': 'chest',
    });
    const one = rig([['Spine', null]]);
    expect(autoBoneMap(one, short)).toEqual({ Spine: 'spine' });
  });

  it('prefers the bone nearest the root when names repeat', () => {
    const rigify = rig([
      ['DEF-upper_arm.L', null],
      ['DEF-upper_arm.L.001', 'DEF-upper_arm.L'],
    ]);
    expect(autoBoneMap(rigify, UNREAL)).toEqual({ 'DEF-upper_arm.L': 'upperarm_l' });
  });

  it('returns an empty map when nothing matches', () => {
    expect(autoBoneMap(rig([['Bone', null]]), rig([['Bone.001', null]]))).toEqual({});
  });
});
