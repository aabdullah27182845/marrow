// @ts-check
// Keyframe interpolation kernels. Allocation-free: V8 boxes fractional numbers passed to calls
// it does not inline, so helpers exchange fractions through `scratch` and take only integers
// and arrays as arguments.

/** @typedef {import('./clip.js').Track} Track */

const U = 0;
const DT = 1;
const TIME = 2;
const scratch = new Float64Array(3);

/**
 * Index of the last keyframe whose time is `<= scratch[TIME]`. Assumes
 * `times[0] <= scratch[TIME] < times[n-1]`.
 * @param {Float32Array} times
 * @returns {number}
 */
function findKey(times) {
  const time = scratch[TIME];
  let lo = 0;
  let hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Copies the value of keyframe `k` into `out` at offset `o`.
 * @param {Track} track
 * @param {number} k
 * @param {Float32Array} out
 * @param {number} o
 */
function copyKey(track, k, out, o) {
  const s = track.stride;
  const from = (track.interpolation === 'cubic' ? k * 3 + 1 : k) * s;
  for (let c = 0; c < s; c++) out[o + c] = track.values[from + c];
}

/**
 * Normalises the quaternion at `out[o..o+4)` in place. A zero quaternion becomes the identity.
 * @param {Float32Array} out
 * @param {number} o
 */
function normalizeAt(out, o) {
  const len = Math.sqrt(
    out[o] * out[o] + out[o + 1] * out[o + 1] + out[o + 2] * out[o + 2] + out[o + 3] * out[o + 3],
  );
  if (len === 0) {
    out[o + 3] = 1;
    return;
  }
  for (let c = 0; c < 4; c++) out[o + c] /= len;
}

/**
 * Shortest-path slerp from keyframe `k` to `k + 1` at `scratch[U]`, normalised.
 * @param {Float32Array} v Linear rotation values.
 * @param {number} k
 * @param {Float32Array} out
 * @param {number} o
 */
function slerpAt(v, k, out, o) {
  const a = k * 4;
  const b = a + 4;
  const t = scratch[U];
  let cos = v[a] * v[b] + v[a + 1] * v[b + 1] + v[a + 2] * v[b + 2] + v[a + 3] * v[b + 3];
  const sign = cos < 0 ? -1 : 1;
  cos *= sign;
  let s0 = 1 - t;
  let s1 = t * sign;
  if (cos < 1 - 1e-6) {
    const omega = Math.acos(cos);
    const sin = Math.sin(omega);
    s0 = Math.sin((1 - t) * omega) / sin;
    s1 = (Math.sin(t * omega) / sin) * sign;
  }
  for (let c = 0; c < 4; c++) out[o + c] = s0 * v[a + c] + s1 * v[b + c];
  normalizeAt(out, o);
}

/**
 * glTF cubic spline (Hermite) from keyframe `k` to `k + 1` at `scratch[U]`, with the keyframe
 * spacing in `scratch[DT]`.
 * @param {Track} track
 * @param {number} k
 * @param {Float32Array} out
 * @param {number} o
 */
function cubicAt(track, k, out, o) {
  const s = track.stride;
  const v = track.values;
  const u = scratch[U];
  const dt = scratch[DT];
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = (u3 - 2 * u2 + u) * dt;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = (u3 - u2) * dt;
  const p0 = (k * 3 + 1) * s;
  const b0 = (k * 3 + 2) * s;
  const a1 = (k + 1) * 3 * s;
  const p1 = ((k + 1) * 3 + 1) * s;
  for (let c = 0; c < s; c++) {
    out[o + c] = h00 * v[p0 + c] + h10 * v[b0 + c] + h01 * v[p1 + c] + h11 * v[a1 + c];
  }
  if (s === 4) normalizeAt(out, o);
}

/**
 * Samples one track and writes `track.stride` numbers into `out` at offset `o`. The time is
 * read from `clock[0]` so that no fractional number crosses a call boundary.
 *
 * Times outside the keyframe range clamp to the first or last value. At a keyframe time the
 * keyframe value is copied exactly. The time is rounded to float32 first, the precision
 * keyframe times are stored in, so `0.1` hits a keyframe stored as `0.1`.
 * @param {Track} track
 * @param {Float64Array} clock `clock[0]` is the time in seconds.
 * @param {Float32Array} out
 * @param {number} o
 */
export function sampleTrack(track, clock, out, o) {
  const time = Math.fround(clock[0]);
  const times = track.times;
  const last = times.length - 1;
  if (time <= times[0]) return copyKey(track, 0, out, o);
  if (time >= times[last]) return copyKey(track, last, out, o);
  scratch[TIME] = time;
  const k = findKey(times);
  if (times[k] === time || track.interpolation === 'step') return copyKey(track, k, out, o);
  const dt = times[k + 1] - times[k];
  scratch[U] = (time - times[k]) / dt;
  scratch[DT] = dt;
  if (track.interpolation === 'cubic') return cubicAt(track, k, out, o);
  const s = track.stride;
  if (s === 4) return slerpAt(track.values, k, out, o);
  const v = track.values;
  const u = scratch[U];
  for (let c = 0; c < s; c++) {
    const a = v[k * s + c];
    out[o + c] = a + (v[(k + 1) * s + c] - a) * u;
  }
}
