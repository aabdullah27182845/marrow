import { createSkeleton } from '../src/skeleton.js';
import { seededRandom } from './helpers.js';

/**
 * Builds a skeleton of `n` bones shaped as a binary tree, with seeded random rest transforms.
 * @param {number} n
 * @param {number} [seed]
 */
export function makeTreeSkeleton(n, seed = 1) {
  const rand = seededRandom(seed);
  const names = [];
  const parents = [];
  const t = [];
  const r = [];
  const s = [];
  for (let i = 0; i < n; i++) {
    names.push(`bone${i}`);
    parents.push(i === 0 ? -1 : (i - 1) >> 1);
    t.push(rand() - 0.5, rand() + 0.1, rand() - 0.5);
    const q = [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5];
    const len = Math.hypot(...q);
    r.push(q[0] / len, q[1] / len, q[2] / len, q[3] / len);
    s.push(0.5 + rand(), 0.5 + rand(), 0.5 + rand());
  }
  return createSkeleton({
    names,
    parents,
    bindTranslations: t,
    bindRotations: r,
    bindScales: s,
  });
}
