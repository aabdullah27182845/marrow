import { GCProfiler, getHeapSpaceStatistics, setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc');

// Measuring itself allocates a few kilobytes; real per-call allocation adds far more.
const NOISE_BYTES = 64 * 1024;
const ATTEMPTS = 5;

function newSpaceUsed() {
  return getHeapSpaceStatistics().find((s) => s.space_name === 'new_space').space_used_size;
}

/**
 * Reports heap allocation while `fn` runs twice in steady state, as a list of findings that is
 * empty for allocation-free code. New objects go to V8's young generation, so its growth
 * measures allocation directly; once it fills, V8 collects it, and each collection is reported.
 *
 * The optimizing compiler allocates while it works and finishes at a time that depends on machine
 * speed, so a measurement can catch its one-off work. Measuring is retried a few times and passes
 * if any attempt is clean: allocation in the code under test shows up in every attempt.
 * @param {() => void} fn
 * @returns {string[]} For the last attempt: one entry per collection, naming its type, or one
 *   entry giving the bytes allocated when no collection ran.
 */
export function steadyStateAllocations(fn) {
  fn();
  let findings = [];
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    gc();
    const profiler = new GCProfiler();
    profiler.start();
    const before = newSpaceUsed();
    fn();
    fn();
    const grown = newSpaceUsed() - before;
    const collections = profiler.stop().statistics.map((s) => s.gcType);
    findings =
      collections.length > 0
        ? collections
        : grown > NOISE_BYTES
          ? [`allocated ${grown} bytes`]
          : [];
    if (findings.length === 0) break;
  }
  return findings;
}
