import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { computeWorld, createPose, createSkeleton } from '@marrowjs/core';
import { RigProvider, useIK, useRig } from '@marrowjs/react';
import { probe, render } from './render.js';

// A straight arm along +Y: shoulder, elbow, wrist, each 1 unit apart.
const arm = createSkeleton({
  names: ['shoulder', 'elbow', 'wrist'],
  parents: [-1, 0, 1],
  bindTranslations: [0, 0, 0, 0, 1, 0, 0, 1, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
});

function wristPosition(pose) {
  const world = new Float32Array(16 * 3);
  computeWorld(arm, pose, world);
  return Array.from(world.subarray(32 + 12, 32 + 15));
}

describe('useIK', () => {
  it('solves toward targetRef with bone names, from the RigProvider', () => {
    const options = { solver: 'twoBone', root: 'shoulder', mid: 'elbow', tip: 'wrist' };
    const { Probe, seen } = probe(() => ({ ik: useIK(options), rig: useRig() }));
    render(createElement(RigProvider, { skeleton: arm }, createElement(Probe)));
    const { ik, rig } = seen[0];
    ik.targetRef.current.set([1, 1, 0]);
    expect(ik.solve()).toBe(true);
    wristPosition(rig.pose).forEach((c, k) => expect(c).toBeCloseTo([1, 1, 0][k], 4));
  });

  it('solves a given pose, keeps solve stable, and picks up new options', () => {
    const { Probe, seen } = probe(({ options }) => useIK(options));
    const base = { solver: 'fabrik', skeleton: arm, chain: ['shoulder', 'elbow', 'wrist'] };
    const { rerender } = render(createElement(Probe, { options: base }));
    const pose = createPose(arm);
    seen[0].targetRef.current = [1.2, 1.2, 0];
    expect(seen[0].solve(pose)).toBe(true);
    wristPosition(pose).forEach((c, k) => expect(c).toBeCloseTo([1.2, 1.2, 0][k], 2));

    rerender(createElement(Probe, { options: { ...base, solver: 'ccd', chain: [0, 1, 2] } }));
    expect(seen[1].solve).toBe(seen[0].solve);
    expect(seen[1].targetRef).toBe(seen[0].targetRef);
    seen[1].targetRef.current = [0, 0, 5];
    expect(seen[1].solve(createPose(arm))).toBe(false);
  });

  it('reports bad options when solving', () => {
    const { Probe, seen } = probe(({ options }) => useIK(options));
    const pose = createPose(arm);
    const attempt = (options) => {
      const { rerender } = render(createElement(Probe, { options }));
      rerender(createElement(Probe, { options }));
      return () => seen.at(-1).solve(pose);
    };
    expect(attempt({ solver: 'spline', skeleton: arm })).toThrow(/unknown solver "spline"/);
    expect(attempt({ solver: 'lookAt' })).toThrow(/pass a skeleton/);
    expect(attempt({ solver: 'lookAt', skeleton: arm, bone: 'tail' })).toThrow(/unknown bone/);
    expect(attempt({ solver: 'lookAt', skeleton: arm, bone: 2 })).not.toThrow();
    const { Probe: Bare, seen: bare } = probe(() =>
      useIK({ solver: 'lookAt', skeleton: arm, bone: 1 }),
    );
    render(createElement(Bare));
    expect(() => bare[0].solve()).toThrow(/needs a pose/);
  });
});
