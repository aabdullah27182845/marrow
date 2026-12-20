import { resetToBind } from '@marrowjs/core';
import { autoBoneMap, createRetargeter, sampleClip } from '@marrowjs/anim';

/** The second character: Mixamo names, bones along +Y, and quite different proportions. */
export const TARGET_OPTIONS = Object.freeze({
  naming: 'mixamo',
  alongBones: true,
  proportions: Object.freeze({ leg: 1.3, torso: 0.85, arm: 1.15, shoulders: 1.25, bulk: 1.15 }),
});

/**
 * @typedef {object} RetargetSettings
 * @property {string} clip Name of the source clip to play.
 * @property {boolean} naive Copy local rotations and the root translation straight across instead
 *   of retargeting, to show what goes wrong without it.
 * @property {number} speed Playback rate.
 */

/**
 * Plays a clip on `source` and transfers it to `target` every frame, mapping bones by name with
 * `autoBoneMap`. Allocation-free per frame.
 * @param {import('@marrowjs/core').Skeleton} source
 * @param {import('@marrowjs/core').Skeleton} target
 * @param {Record<string, import('@marrowjs/anim').Clip>} clips Clips authored for `source`.
 * @param {import('@marrowjs/core').Pose} sourcePose Written every frame.
 * @param {import('@marrowjs/core').Pose} targetPose Written every frame.
 */
export function createRetargetDemo(source, target, clips, sourcePose, targetPose) {
  const boneMap = autoBoneMap(source, target);
  const retargeter = createRetargeter(source, target, boneMap);
  const pairs = Object.entries(boneMap).map(([s, t]) => [source.indexOf(s), target.indexOf(t)]);
  const sourceRoot = Array.from(source.parents).indexOf(-1);
  const targetRoot = target.indexOf(boneMap[source.names[sourceRoot]]);
  let time = 0;

  /**
   * @param {RetargetSettings} settings
   * @param {number} dt Seconds since the last update.
   */
  function update(settings, dt) {
    time += dt * settings.speed;
    resetToBind(source, sourcePose);
    const clip = clips[settings.clip];
    if (clip) sampleClip(clip, source, time, sourcePose);
    if (settings.naive) copyNaively();
    else retargeter.apply(sourcePose, targetPose);
  }

  function copyNaively() {
    resetToBind(target, targetPose);
    for (let p = 0; p < pairs.length; p++) {
      const s = pairs[p][0] * 4;
      const t = pairs[p][1] * 4;
      for (let k = 0; k < 4; k++) targetPose.rotations[t + k] = sourcePose.rotations[s + k];
    }
    for (let k = 0; k < 3; k++) {
      targetPose.translations[targetRoot * 3 + k] = sourcePose.translations[sourceRoot * 3 + k];
    }
  }

  return { boneMap, update };
}
