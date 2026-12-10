import { GCProfiler, setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc');

/**
 * Returns the garbage collections V8 performs while `fn` runs twice in steady state. V8 only
 * collects when allocation fills the heap, so a loop long enough to allocate megabytes if it
 * allocated anything must report none.
 *
 * `fn` runs once first, unmeasured, because the optimizing compiler allocates while it works and
 * finishes at a time that depends on machine speed. A full collection then clears any marking
 * work left over from setup.
 * @param {() => void} fn
 * @returns {string[]} One entry per collection, naming its type.
 */
export function steadyStateCollections(fn) {
  fn();
  gc();
  const profiler = new GCProfiler();
  profiler.start();
  fn();
  fn();
  return profiler.stop().statistics.map((s) => s.gcType);
}
