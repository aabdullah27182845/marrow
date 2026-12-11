import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrow/anim', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrow/anim');
    expect(Object.keys(mod).sort()).toEqual([
      'addPoses',
      'applyMask',
      'blendPoses',
      'createBlendTree1D',
      'createClip',
      'createMask',
      'createStateMachine',
      'sampleClip',
      'subtractPoses',
    ]);
  });

  it('has no runtime dependencies', () => {
    expect(pkg.dependencies ?? {}).toEqual({});
  });
});
