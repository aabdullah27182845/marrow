import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrow/ik', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrow/ik');
    expect(Object.keys(mod).sort()).toEqual([
      'ballConstraint',
      'createIKScratch',
      'hingeConstraint',
      'solveCCD',
      'solveFABRIK',
      'solveLookAt',
      'solveTwoBone',
      'twistConstraint',
    ]);
  });

  it('depends only on other @marrow packages', () => {
    const deps = Object.keys(pkg.dependencies ?? {});
    expect(deps.every((name) => name.startsWith('@marrow/'))).toBe(true);
  });
});
