import { describe, expect, it } from 'vitest';
import { computeWorld, createPose } from '@marrowjs/core';
import { CONSTRAINTS, SOLVERS, createIKDemo } from '../src/ik-demo.js';
import { createTentacle } from '../src/tentacle.js';

function setup() {
  const [skeleton] = createTentacle().skeletons;
  const pose = createPose(skeleton);
  const demo = createIKDemo(skeleton, pose);
  const world = new Float32Array(16 * skeleton.boneCount);
  const tip = () => {
    computeWorld(skeleton, pose, world);
    const o = (skeleton.boneCount - 1) * 16;
    return [world[o + 12], world[o + 13], world[o + 14]];
  };
  return { pose, demo, tip };
}

const base = { constraints: 'none', iterations: 20, weight: 1, usePole: false, maxAngle: Math.PI };

describe('createIKDemo', () => {
  it('lists every solver and constraint mode', () => {
    expect(SOLVERS.map((s) => s.id)).toEqual(['two-bone', 'ccd', 'fabrik', 'look-at']);
    expect(CONSTRAINTS.map((c) => c.id)).toEqual(['none', 'hinge', 'ball']);
  });

  for (const solver of ['two-bone', 'ccd', 'fabrik']) {
    it(`reaches a reachable target with ${solver}`, () => {
      const { demo, tip } = setup();
      demo.target.set([0.8, 1.5, 0.3]);
      expect(demo.solve({ ...base, solver, iterations: 40 })).toBe(true);
      const [x, y, z] = tip();
      expect(Math.sqrt((x - 0.8) ** 2 + (y - 1.5) ** 2 + (z - 0.3) ** 2)).toBeLessThan(2e-3);
    });
  }

  it('reports an unreachable target', () => {
    const { demo } = setup();
    demo.target.set([0, 10, 0.5]);
    for (const solver of ['two-bone', 'ccd', 'fabrik']) {
      expect(demo.solve({ ...base, solver })).toBe(false);
    }
  });

  it('aims the chain at the target with look-at', () => {
    const { demo, tip } = setup();
    demo.target.set([3, 0.0001, 0]);
    expect(demo.solve({ ...base, solver: 'look-at' })).toBe(true);
    const [x, y] = tip();
    expect(x).toBeCloseTo(2.4, 4);
    expect(y).toBeCloseTo(0, 3);
  });

  it('limits look-at to maxAngle', () => {
    const { demo } = setup();
    demo.target.set([3, 0, 0]);
    expect(demo.solve({ ...base, solver: 'look-at', maxAngle: 0.3 })).toBe(false);
  });

  it('solves with every constraint mode and a pole', () => {
    const { demo } = setup();
    demo.target.set([0.5, 1.2, 0.5]);
    demo.pole.set([0, 1, 2]);
    for (const constraints of ['hinge', 'ball']) {
      for (const solver of ['ccd', 'fabrik']) {
        expect(typeof demo.solve({ ...base, solver, constraints })).toBe('boolean');
      }
    }
    expect(demo.solve({ ...base, solver: 'two-bone', usePole: true })).toBe(true);
  });

  it('resets to bind every call, so weight 0 shows the bind pose', () => {
    const { pose, demo } = setup();
    demo.target.set([0.8, 1.5, 0.3]);
    demo.solve({ ...base, solver: 'fabrik' });
    demo.solve({ ...base, solver: 'fabrik', weight: 0 });
    for (let i = 0; i < pose.rotations.length; i++) {
      expect(pose.rotations[i]).toBeCloseTo(i % 4 === 3 ? 1 : 0, 9);
    }
  });
});
