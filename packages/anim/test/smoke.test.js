import { describe, expect, it } from 'vitest';
import pkg from '../package.json';

describe('@marrowjs/anim', () => {
  it('resolves through its package exports', async () => {
    const mod = await import('@marrowjs/anim');
    expect(Object.keys(mod).sort()).toEqual([
      'addPoses',
      'applyMask',
      'autoBoneMap',
      'blendPoses',
      'canonicalBone',
      'createBlendTree1D',
      'createClip',
      'createMask',
      'createRetargeter',
      'createStateMachine',
      'sampleClip',
      'subtractPoses',
    ]);
  });

  it('has no runtime dependencies', () => {
    expect(pkg.dependencies ?? {}).toEqual({});
  });
});
