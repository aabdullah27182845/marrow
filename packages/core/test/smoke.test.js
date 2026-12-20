import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrowjs/core', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrowjs/core');
    expect(typeof mod).toBe('object');
  });

  it('has no runtime dependencies', () => {
    expect(pkg.dependencies ?? {}).toEqual({});
  });
});
