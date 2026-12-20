import { describe, expect, it } from 'vitest';
import { createPose, resetToBind } from '@marrowjs/core';
import { blendPoses, sampleClip } from '@marrowjs/anim';
import { createBiped } from '../src/biped.js';
import { createBipedClips } from '../src/biped-clips.js';
import { DEMOS, createBlendDemo } from '../src/blend-demo.js';

function setup() {
  const { skeleton } = createBiped();
  const clips = createBipedClips();
  const pose = createPose(skeleton);
  return { skeleton, clips, pose, demo: createBlendDemo(skeleton, clips, pose) };
}

const base = {
  demo: 'two-clip',
  clipA: 'walk',
  clipB: 'run',
  weight: 0.5,
  upperBodyOnly: false,
  speed: 0,
  waveRequests: 0,
};

describe('createBlendDemo', () => {
  it('lists its demos', () => {
    expect(DEMOS.map((d) => d.id)).toEqual(['two-clip', 'tree', 'machine']);
  });

  it('blends two clips by the weight', () => {
    const { skeleton, clips, pose, demo } = setup();
    demo.update({ ...base, weight: 0.3 }, 0.4);
    const a = resetToBind(skeleton, createPose(skeleton));
    const b = resetToBind(skeleton, createPose(skeleton));
    sampleClip(clips.walk, skeleton, 0.4, a);
    sampleClip(clips.run, skeleton, 0.4, b);
    expect(pose).toEqual(blendPoses(a, b, 0.3, createPose(skeleton)));
  });

  it('keeps clip A on the legs when B is masked to the upper body', () => {
    const { skeleton, clips, pose, demo } = setup();
    demo.update({ ...base, clipB: 'wave', weight: 1, upperBodyOnly: true }, 0.5);
    const walk = resetToBind(skeleton, createPose(skeleton));
    const wave = resetToBind(skeleton, createPose(skeleton));
    sampleClip(clips.walk, skeleton, 0.5, walk);
    sampleClip(clips.wave, skeleton, 0.5, wave);
    const bone = (p, name) =>
      Array.from(p.rotations.subarray(skeleton.indexOf(name) * 4).slice(0, 4));
    expect(bone(pose, 'thighL')).toEqual(bone(walk, 'thighL'));
    expect(bone(pose, 'upperArmR')).toEqual(bone(wave, 'upperArmR'));
  });

  it('plays the blend tree in step at any speed', () => {
    const { pose, demo } = setup();
    for (const speed of [0, 0.7, 2, 4.5]) {
      demo.update({ ...base, demo: 'tree', speed }, 1 / 60);
      for (const v of pose.rotations) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('runs the state machine from idle to moving, and waves once when asked', () => {
    const { demo } = setup();
    const settings = { ...base, demo: 'machine' };
    const step = (seconds) => {
      for (let t = 0; t < seconds; t += 1 / 30) demo.update(settings, 1 / 30);
    };
    step(0.5);
    expect(demo.machine.state).toBe('idle');
    settings.speed = 2;
    step(1);
    expect(demo.machine.state).toBe('move');
    settings.waveRequests = 1; // asked while moving: waits for idle
    step(0.5);
    expect(demo.machine.state).toBe('move');
    settings.speed = 0;
    step(1);
    expect(demo.machine.state).toBe('wave');
    step(2.5);
    expect(demo.machine.state).toBe('idle');
    step(1);
    expect(demo.machine.state).toBe('idle');
  });
});
