// @ts-check

/**
 * @typedef {'translation'|'rotation'|'scale'} TrackPath
 * @typedef {'step'|'linear'|'cubic'} Interpolation
 */

/**
 * One animated channel of one bone.
 *
 * `values` holds `stride` numbers per keyframe (3 for translation and scale, 4 for rotation).
 * Cubic tracks follow glTF cubic-spline layout: three entries per keyframe, in order in-tangent,
 * value, out-tangent.
 * @typedef {object} Track
 * @property {number|string} bone Bone index, or bone name resolved against each skeleton.
 * @property {TrackPath} path
 * @property {Float32Array} times Keyframe times in seconds, strictly increasing.
 * @property {Float32Array} values
 * @property {Interpolation} interpolation
 * @property {number} stride Numbers per value: 3 or 4.
 */

/**
 * @typedef {object} Clip
 * @property {string} name
 * @property {number} duration Largest keyframe time over all tracks, in seconds.
 * @property {readonly Track[]} tracks
 */

/**
 * @typedef {object} TrackInput
 * @property {number|string} bone
 * @property {TrackPath} path
 * @property {ArrayLike<number>} times
 * @property {ArrayLike<number>} values
 * @property {Interpolation} [interpolation='linear']
 */

const STRIDES = { translation: 3, rotation: 4, scale: 3 };
const INTERPOLATIONS = ['step', 'linear', 'cubic'];

/**
 * @param {TrackInput} input
 * @param {number} i
 * @returns {Track}
 */
function createTrack(input, i) {
  const where = `createClip: tracks[${i}]`;
  const { bone, path } = input;
  const interpolation = input.interpolation ?? 'linear';
  const validBone =
    (typeof bone === 'string' && bone.length > 0) || (Number.isInteger(bone) && bone >= 0);
  if (!validBone) {
    throw new Error(`${where}.bone must be a bone index or a non-empty name, got ${bone}`);
  }
  if (!Object.hasOwn(STRIDES, path)) {
    throw new Error(`${where}.path must be translation, rotation or scale, got "${path}"`);
  }
  if (!INTERPOLATIONS.includes(interpolation)) {
    throw new Error(`${where}.interpolation must be step, linear or cubic, got "${interpolation}"`);
  }
  const times = Float32Array.from(input.times ?? []);
  if (times.length === 0) throw new Error(`${where} has no keyframes`);
  for (let k = 1; k < times.length; k++) {
    if (!(times[k] > times[k - 1])) {
      throw new Error(`${where}.times must be strictly increasing (at keyframe ${k})`);
    }
  }
  const stride = STRIDES[path];
  const expected = times.length * stride * (interpolation === 'cubic' ? 3 : 1);
  const values = Float32Array.from(input.values ?? []);
  if (values.length !== expected) {
    throw new Error(
      `${where}.values must have length ${expected} for ${times.length} ${interpolation} ` +
        `${path} keyframes, got ${values.length}`,
    );
  }
  return Object.freeze({ bone, path, times, values, interpolation, stride });
}

/**
 * Creates an animation clip. Validates every track and copies its data into typed arrays.
 * @param {{ name?: string, tracks: TrackInput[] }} data
 * @returns {Clip}
 */
export function createClip({ name = '', tracks }) {
  if (!Array.isArray(tracks)) throw new Error('createClip: tracks must be an array');
  const built = tracks.map(createTrack);
  let duration = 0;
  for (const track of built) duration = Math.max(duration, track.times[track.times.length - 1]);
  return Object.freeze({ name, duration, tracks: Object.freeze(built) });
}

/** @type {WeakMap<Clip, WeakMap<object, Int16Array>>} */
const resolvedByClip = new WeakMap();

/**
 * Bone index of every track of `clip` on `skeleton`, `-1` where the bone is missing. Computed
 * once per clip and skeleton pair, then served from a cache without allocating.
 * @param {Clip} clip
 * @param {{ boneCount: number, indexOf(name: string): number }} skeleton
 * @returns {Int16Array}
 */
export function resolveTrackBones(clip, skeleton) {
  let bySkeleton = resolvedByClip.get(clip);
  if (bySkeleton === undefined) {
    bySkeleton = new WeakMap();
    resolvedByClip.set(clip, bySkeleton);
  }
  let indices = bySkeleton.get(skeleton);
  if (indices === undefined) {
    indices = new Int16Array(clip.tracks.length);
    for (let i = 0; i < clip.tracks.length; i++) {
      const bone = clip.tracks[i].bone;
      const index = typeof bone === 'string' ? skeleton.indexOf(bone) : bone;
      indices[i] = index < skeleton.boneCount ? index : -1;
    }
    bySkeleton.set(skeleton, indices);
  }
  return indices;
}
