import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrow/react', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrow/react');
    expect(typeof mod).toBe('object');
  });

  it('declares react only as a peer dependency', () => {
    expect(pkg.dependencies?.react).toBeUndefined();
    expect(pkg.peerDependencies?.react).toBeDefined();
  });
});
