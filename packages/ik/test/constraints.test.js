import { describe, expect, it } from 'vitest';
import { quat } from '@marrowjs/core';
import { ballConstraint, hingeConstraint, twistConstraint } from '@marrowjs/ik';
import { constrainAt } from '../src/constraints.js';
import { randomQuat, seededRandom, violation } from './helpers.js';

const IDENTITY = [0, 0, 0, 1];
const axisAngle = (axis, angle) => Array.from(quat.fromAxisAngle(quat.create(), axis, angle));
const sameRotation = (a, b) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);

function project(entry, local, bind = IDENTITY) {
  const out = Float64Array.from(local);
  constrainAt(entry, bind, 0, out, 0);
  return out;
}

describe('constraint factories', () => {
  it('normalize the axis and freeze the result', () => {
    const c = hingeConstraint({ axis: [0, 0, 2], min: -1, max: 1 });
    expect(Array.from(c.axis)).toEqual([0, 0, 1]);
    expect(c).toMatchObject({ type: 'hinge', min: -1, max: 1 });
    expect(Object.isFrozen(c)).toBe(true);
  });

  it('default to a full turn for hinges and +Y for ball and twist axes', () => {
    expect(hingeConstraint({ axis: [1, 0, 0] })).toMatchObject({ min: -Math.PI, max: Math.PI });
    expect(Array.from(ballConstraint({ maxAngle: 1 }).axis)).toEqual([0, 1, 0]);
    expect(Array.from(twistConstraint({ min: 0, max: 1 }).axis)).toEqual([0, 1, 0]);
  });

  it('reject bad axes and ranges', () => {
    expect(() => hingeConstraint({ axis: [0, 0, 0] })).toThrow(/non-zero/);
    expect(() => hingeConstraint({ axis: [1, 0] })).toThrow(/axis/);
    expect(() => hingeConstraint({ axis: [1, 0, 0], min: 1, max: 0 })).toThrow(/min <= max/);
    expect(() => twistConstraint({ min: -4, max: 0 })).toThrow(/min <= max/);
    expect(() => ballConstraint({ maxAngle: -1 })).toThrow(/maxAngle/);
    expect(() => ballConstraint({ maxAngle: 4 })).toThrow(/maxAngle/);
    expect(() => ballConstraint({})).toThrow(/maxAngle/);
  });
});

describe('constraint projection', () => {
  const x = [1, 0, 0];
  const y = [0, 1, 0];

  it('leaves rotations inside the limits alone', () => {
    const r = axisAngle(x, 0.3);
    expect(sameRotation(project(hingeConstraint({ axis: x, min: 0, max: 1 }), r), r)).toBeCloseTo(
      1,
      7,
    );
    expect(sameRotation(project(ballConstraint({ maxAngle: 0.5 }), r), r)).toBeCloseTo(1, 7);
    expect(sameRotation(project(twistConstraint({ min: -1, max: 1 }), r), r)).toBeCloseTo(1, 7);
    expect(project(null, r)).toEqual(Float64Array.from(r));
  });

  it('hinge drops rotation off its axis and clamps the angle', () => {
    const r = quat.multiply(quat.create(), axisAngle(x, 1.5), axisAngle(y, 0.4));
    const c = hingeConstraint({ axis: x, min: -1, max: 1 });
    expect(sameRotation(project(c, r), axisAngle(x, 1))).toBeCloseTo(1, 6);
  });

  it('ball clamps swing and keeps twist', () => {
    const r = quat.multiply(quat.create(), axisAngle(x, 1), axisAngle(y, 0.7));
    const out = project(ballConstraint({ maxAngle: 0.25 }), r);
    const expected = quat.multiply(quat.create(), axisAngle(x, 0.25), axisAngle(y, 0.7));
    expect(sameRotation(out, expected)).toBeCloseTo(1, 6);
  });

  it('twist clamps twist and keeps swing', () => {
    const r = quat.multiply(quat.create(), axisAngle(x, 1), axisAngle(y, -2));
    const out = project(twistConstraint({ min: -0.5, max: 0.5 }), r);
    const expected = quat.multiply(quat.create(), axisAngle(x, 1), axisAngle(y, -0.5));
    expect(sameRotation(out, expected)).toBeCloseTo(1, 6);
  });

  it('measures limits relative to the bind rotation', () => {
    const bind = axisAngle(y, 2);
    const local = quat.multiply(quat.create(), bind, axisAngle(x, 1));
    const out = project(hingeConstraint({ axis: x, min: 0, max: 0.5 }), local, bind);
    const expected = quat.multiply(quat.create(), bind, axisAngle(x, 0.5));
    expect(sameRotation(out, expected)).toBeCloseTo(1, 6);
  });

  it('applies arrays in order and satisfies every entry, over random rotations', () => {
    const rand = seededRandom(9);
    const entry = [
      ballConstraint({ maxAngle: 0.4, axis: x }),
      twistConstraint({ axis: x, min: 0, max: 0.2 }),
    ];
    const kinds = [
      hingeConstraint({ axis: [0, 0.6, 0.8], min: -0.3, max: 1 }),
      ballConstraint({ maxAngle: 0.1, axis: [0, 0, 1] }),
      twistConstraint({ axis: [0.6, 0.8, 0], min: -2, max: -1 }),
      entry,
    ];
    for (let c = 0; c < 200; c++) {
      const bind = randomQuat(rand);
      const local = randomQuat(rand);
      for (const k of kinds) {
        const out = project(k, local, bind);
        for (const one of [k].flat()) expect(violation(one, bind, out)).toBeLessThan(1e-6);
      }
    }
  });
});
