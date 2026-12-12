// @ts-check

/** @typedef {{ boneCount: number, names: readonly string[], parents: ArrayLike<number> }} SkeletonLike */

// Body parts and the words rigs use for them, after splitting names into lowercase words.
const PARTS = {
  hips: ['hips', 'hip', 'pelvis'],
  neck: ['neck'],
  head: ['head'],
  shoulder: ['shoulder', 'clavicle', 'collar'],
  upperarm: ['upperarm', 'arm', 'uparm'],
  forearm: ['forearm', 'lowerarm'],
  hand: ['hand', 'wrist'],
  thigh: ['thigh', 'upleg', 'upperleg'],
  shin: ['shin', 'calf', 'leg', 'lowerleg', 'knee'],
  foot: ['foot', 'ankle'],
  toe: ['toe', 'toes', 'toebase', 'ball'],
  thumb: ['thumb'],
  index: ['index', 'indexfinger', 'pointer'],
  middle: ['middle', 'middlefinger'],
  ring: ['ring', 'ringfinger'],
  pinky: ['pinky', 'little', 'littlefinger'],
};
const SPINE = ['spine', 'chest', 'upperchest', 'torso', 'abdomen'];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
// Words that only carry rig or exporter conventions.
const NOISE = new Set([
  'def',
  'org',
  'mch',
  'bip',
  'bip01',
  'b',
  'bone',
  'jnt',
  'joint',
  'j',
  'mixamorig',
  'cc',
  'base',
  'rig',
]);
const LOOKUP = new Map();
for (const [part, words] of Object.entries(PARTS)) for (const word of words) LOOKUP.set(word, part);

/**
 * Splits a bone name into lowercase words: namespaces are dropped ("mixamorig:LeftArm"),
 * camelCase and digits split ("upperArmL" → upper arm l), and separators break words.
 * @param {string} name
 */
function words(name) {
  const local = name.slice(name.lastIndexOf(':') + 1).replace(/^mixamorig\d*/i, '');
  return local
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

/**
 * The body part a bone name describes, as `'left.hand'`, `'hips'`, `'spine'` or
 * `'left.index.2'`, or `null` when the name is not recognised.
 * @param {string} name
 */
export function canonicalBone(name) {
  let side = '';
  let number = '';
  const rest = [];
  for (const word of words(name)) {
    if (word === 'left' || word === 'l') side = 'left.';
    else if (word === 'right' || word === 'r') side = 'right.';
    else if (/^\d+$/.test(word)) number = String(Number(word));
    else if (!NOISE.has(word)) rest.push(word);
  }
  // Fingers first, since their names often include the hand ("LeftHandIndex1").
  for (const word of rest) {
    const part = LOOKUP.get(word);
    if (FINGERS.includes(part)) return `${side}${part}.${number || '1'}`;
  }
  // Two-word parts first ("upper arm", "lower leg"), then single words.
  for (let i = 0; i < rest.length; i++) {
    const pair = rest[i] + (rest[i + 1] ?? '');
    const single = rest[i];
    if (SPINE.includes(pair) || SPINE.includes(single)) return 'spine';
    const part = LOOKUP.get(pair) ?? LOOKUP.get(single);
    if (part === undefined) continue;
    return part === 'hips' || part === 'neck' || part === 'head' ? part : side + part;
  }
  return null;
}

/**
 * Best-effort bone map between two humanoid skeletons, matched by common bone names. Handles
 * the naming of Mixamo, Unreal, Blender (Rigify and plain), 3ds Max Biped and similar rigs:
 * sides written as Left, L, _l or .L; namespaces such as `mixamorig:`; and words such as
 * upper arm / arm, shin / calf / leg. Spine bones (spine, chest and numbered spines) are matched
 * by their order from the hips up: the first to the first, the last to the last, and those in
 * between spread evenly. When two bones of one skeleton describe the same part, the one nearest
 * the root wins. Check the result: unusual names are left out rather than guessed.
 * @param {SkeletonLike} source
 * @param {SkeletonLike} target
 * @returns {Record<string, string>} Source bone name to target bone name.
 */
export function autoBoneMap(source, target) {
  const a = classify(source);
  const b = classify(target);
  /** @type {Record<string, string>} */
  const map = {};
  for (const [part, i] of a.parts) {
    const j = b.parts.get(part);
    if (j !== undefined) map[source.names[i]] = target.names[j];
  }
  const ns = a.spine.length;
  const nt = b.spine.length;
  if (ns > 0 && nt > 0) {
    const used = new Set();
    // The ends first, so rounding in the middle never takes the top of the chain.
    const order = [
      0,
      ...(ns > 1 ? [ns - 1] : []),
      ...Array.from({ length: ns - 2 }, (_, k) => k + 1),
    ];
    for (const k of order) {
      const j = b.spine[ns === 1 ? 0 : Math.round((k * (nt - 1)) / (ns - 1))];
      if (used.has(j)) continue;
      used.add(j);
      map[source.names[a.spine[k]]] = target.names[j];
    }
  }
  return map;
}

/** @param {SkeletonLike} skeleton */
function classify(skeleton) {
  const depth = new Int32Array(skeleton.boneCount);
  /** @type {Map<string, number>} */
  const parts = new Map();
  const spine = [];
  for (let i = 0; i < skeleton.boneCount; i++) {
    const p = skeleton.parents[i];
    depth[i] = p < 0 ? 0 : depth[p] + 1;
    const part = canonicalBone(skeleton.names[i]);
    if (part === 'spine') spine.push(i);
    else if (part !== null) {
      const seen = parts.get(part);
      if (seen === undefined || depth[i] < depth[seen]) parts.set(part, i);
    }
  }
  spine.sort((x, y) => depth[x] - depth[y] || x - y);
  return { parts, spine };
}
