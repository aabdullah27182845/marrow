// @ts-check
import { createClip } from '@marrowjs/anim';
import { readAccessor } from './accessors.js';

const INTERPOLATION = { STEP: 'step', LINEAR: 'linear', CUBICSPLINE: 'cubic' };
const PATHS = new Set(['translation', 'rotation', 'scale']);

/**
 * Converts a glTF animation into a clip. Each channel becomes a track whose bone is the target
 * node's unique name, so the clip plays on any skeleton that has bones with those names.
 * Channels for morph target `weights` are skipped.
 * @param {any} json
 * @param {Uint8Array[]} buffers
 * @param {number} index
 * @param {string[]} names Unique node names.
 * @returns {ReturnType<typeof import('@marrowjs/anim').createClip>}
 */
export function buildClip(json, buffers, index, names) {
  const animation = json.animations[index];
  const tracks = [];
  for (const channel of animation.channels ?? []) {
    const { node, path } = channel.target ?? {};
    if (node === undefined || !PATHS.has(path)) continue;
    const sampler = animation.samplers[channel.sampler];
    if (!sampler) throw new Error(`loadGLTF: animation ${index} uses a missing sampler`);
    const interpolation = INTERPOLATION[sampler.interpolation ?? 'LINEAR'];
    if (!interpolation) {
      throw new Error(`loadGLTF: unknown interpolation "${sampler.interpolation}"`);
    }
    tracks.push({
      bone: names[node],
      path,
      interpolation,
      times: readAccessor(json, buffers, sampler.input),
      values: readAccessor(json, buffers, sampler.output),
    });
  }
  const name = typeof animation.name === 'string' ? animation.name : `animation_${index}`;
  return createClip({ name, tracks });
}
