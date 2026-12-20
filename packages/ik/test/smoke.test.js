import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrowjs/ik', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrowjs/ik');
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

  it('depends only on other @marrowjs packages', () => {
    const deps = Object.keys(pkg.dependencies ?? {});
    expect(deps.every((name) => name.startsWith('@marrowjs/'))).toBe(true);
  });
});
