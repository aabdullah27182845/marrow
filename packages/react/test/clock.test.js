import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createAnimationClock, useAnimationClock } from '@marrowjs/react';
import { probe, render } from './render.js';

describe('createAnimationClock', () => {
  it('advances by real time times speed, and not while paused', () => {
    const clock = createAnimationClock({ speed: 2 });
    clock.step(0.25);
    expect([clock.time, clock.delta]).toEqual([0.5, 0.5]);
    clock.playing = false;
    clock.step(0.25);
    expect([clock.time, clock.delta]).toEqual([0.5, 0]);
    clock.seek(3);
    expect(clock.time).toBe(3);
  });

  it('notifies subscribers after each step until they unsubscribe', () => {
    const clock = createAnimationClock();
    const times = [];
    const off = clock.subscribe((c) => times.push(c.time));
    clock.step(0.1);
    clock.step(0.1);
    off();
    clock.step(0.1);
    expect(times).toEqual([0.1, expect.closeTo(0.2, 9)]);
  });
});

describe('useAnimationClock', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs every animation frame without re-rendering the component', () => {
    const { Probe, seen } = probe(useAnimationClock);
    const { stats, unmount } = render(createElement(Probe));
    const clock = seen[0];
    let frames = 0;
    clock.subscribe(() => (frames += 1));
    act(() => vi.advanceTimersByTime(1000));

    expect(frames).toBeGreaterThanOrEqual(59);
    expect(clock.time).toBeCloseTo(1, 1);
    expect(stats.commits).toBe(1);
    expect(seen).toHaveLength(1);

    unmount();
    const time = clock.time;
    vi.advanceTimersByTime(500);
    expect(clock.time).toBe(time);
  });

  it('keeps the same clock when playing and speed change', () => {
    const { Probe, seen } = probe(useAnimationClock);
    const { rerender } = render(createElement(Probe, { speed: 2 }));
    act(() => vi.advanceTimersByTime(500));
    expect(seen.at(-1).time).toBeCloseTo(1, 1);

    rerender(createElement(Probe, { playing: false }));
    const time = seen.at(-1).time;
    act(() => vi.advanceTimersByTime(500));
    expect(seen.at(-1)).toBe(seen[0]);
    expect(seen[0].time).toBe(time);
  });

  it('caps the real time between frames', () => {
    const { Probe, seen } = probe(useAnimationClock);
    render(createElement(Probe, { maxDelta: 0.05 }));
    act(() => vi.advanceTimersByTime(16));
    expect(seen[0].delta).toBeLessThanOrEqual(0.05);
  });
});
