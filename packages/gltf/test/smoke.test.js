import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrowjs/gltf', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrowjs/gltf');
    expect(typeof mod.loadGLTF).toBe('function');
  });

  it('depends only on other @marrowjs packages', () => {
    const deps = Object.keys(pkg.dependencies ?? {});
    expect(deps.every((name) => name.startsWith('@marrowjs/'))).toBe(true);
  });
});
