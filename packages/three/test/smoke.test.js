import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrow/three', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrow/three');
    expect(typeof mod).toBe('object');
  });

  it('declares three only as a peer dependency', () => {
    expect(pkg.dependencies?.three).toBeUndefined();
    expect(pkg.peerDependencies?.three).toBeDefined();
  });
});
