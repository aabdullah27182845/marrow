import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrowjs/three', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrowjs/three');
    expect(Object.keys(mod).sort()).toEqual([
      'createThreeSkeleton',
      'createThreeSkeletonBridge',
      'syncToThree',
    ]);
  });

  it('declares three only as a peer dependency', () => {
    expect(pkg.dependencies?.three).toBeUndefined();
    expect(pkg.peerDependencies?.three).toBeDefined();
  });
});
