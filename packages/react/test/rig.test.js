import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { createSkeleton } from '@marrowjs/core';
import { RigProvider, useRig, useSkeleton } from '@marrowjs/react';
import { probe, render } from './render.js';

const DATA = {
  names: ['root', 'arm'],
  parents: [-1, 0],
  bindTranslations: [0, 0, 0, 0, 1, 0],
  bindRotations: [0, 0, 0, 1, 0, 0, 0, 1],
};

describe('useSkeleton', () => {
  it('builds a skeleton once per source and passes skeletons through', () => {
    const { Probe, seen } = probe(({ source }) => useSkeleton(source));
    const { rerender } = render(createElement(Probe, { source: DATA }));
    rerender(createElement(Probe, { source: DATA }));
    expect(seen[0].names).toEqual(['root', 'arm']);
    expect(seen[1]).toBe(seen[0]);

    const skeleton = createSkeleton(DATA);
    rerender(createElement(Probe, { source: skeleton }));
    expect(seen[2]).toBe(skeleton);
    rerender(createElement(Probe, { source: null }));
    expect(seen[3]).toBeNull();
  });
});

describe('RigProvider and useRig', () => {
  it('shares one skeleton and pose with every child', () => {
    const { Probe, seen } = probe(useRig);
    const tree = () =>
      createElement(RigProvider, { skeleton: DATA }, createElement(Probe), createElement(Probe));
    const { rerender } = render(tree());
    rerender(tree());
    expect(seen).toHaveLength(4);
    expect(seen.every((rig) => rig === seen[0])).toBe(true);
    expect(seen[0].skeleton.names).toEqual(['root', 'arm']);
    expect(Array.from(seen[0].pose.translations)).toEqual([0, 0, 0, 0, 1, 0]);
  });

  it('throws a clear error outside a provider', () => {
    const { Probe } = probe(useRig);
    const quiet = console.error;
    console.error = () => {};
    try {
      expect(() => render(createElement(Probe))).toThrow(/no RigProvider/);
    } finally {
      console.error = quiet;
    }
  });
});
