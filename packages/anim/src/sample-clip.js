// @ts-check
import { resolveTrackBones } from './clip.js';
import { sampleTrack } from './interpolate.js';

/** @typedef {import('./clip.js').Clip} Clip */

/**
 * `clock[0]` is the time `sampleClipAtClock` samples at. Internal callers write the time here
 * instead of passing it, because V8 boxes fractional arguments to calls it does not inline.
 */
export const clock = new Float64Array(1);

/**
 * Samples a clip into a pose. Only animated channels are written; call `resetToBind` first if
 * bones the clip does not animate should return to the bind pose. Tracks whose bone is missing
 * from the skeleton are skipped. Allocation-free after the first call for a clip and skeleton.
 * @param {Clip} clip
 * @param {{ boneCount: number, indexOf(name: string): number }} skeleton
 * @param {number} time Seconds.
 * @param {{ translations: Float32Array, rotations: Float32Array, scales: Float32Array }} pose
 * @param {{ loop?: boolean }} [options] `loop` (default `true`) wraps `time` into
 *   `[0, duration)`. Otherwise time clamps to the first and last keyframes.
 * @returns {typeof pose} pose
 */
export function sampleClip(clip, skeleton, time, pose, options) {
  clock[0] = time;
  return sampleClipAtClock(clip, skeleton, pose, options === undefined || options.loop !== false);
}

/**
 * `sampleClip` at the time in `clock[0]`, which it may overwrite.
 * @param {Clip} clip
 * @param {{ boneCount: number, indexOf(name: string): number }} skeleton
 * @param {{ translations: Float32Array, rotations: Float32Array, scales: Float32Array }} pose
 * @param {boolean} loop
 * @returns {typeof pose} pose
 */
export function sampleClipAtClock(clip, skeleton, pose, loop) {
  const duration = clip.duration;
  if (loop && duration > 0) {
    clock[0] %= duration;
    if (clock[0] < 0) clock[0] += duration;
  }
  const bones = resolveTrackBones(clip, skeleton);
  const tracks = clip.tracks;
  for (let i = 0; i < tracks.length; i++) {
    const bone = bones[i];
    if (bone < 0) continue;
    const track = tracks[i];
    if (track.path === 'rotation') sampleTrack(track, clock, pose.rotations, bone * 4);
    else if (track.path === 'translation') sampleTrack(track, clock, pose.translations, bone * 3);
    else sampleTrack(track, clock, pose.scales, bone * 3);
  }
  return pose;
}
