import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrowjs/react', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrowjs/react');
    expect(Object.keys(mod).sort()).toEqual([
      'RigProvider',
      'createAnimationClock',
      'useAnimationClock',
      'useIK',
      'useRig',
      'useSkeleton',
    ]);
  });

  it('declares react only as a peer dependency', () => {
    expect(pkg.dependencies?.react).toBeUndefined();
    expect(pkg.peerDependencies?.react).toBeDefined();
  });
});
