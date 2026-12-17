// @ts-check
import { useEffect, useState } from 'react';

/**
 * @typedef {object} AnimationClock
 * @property {number} time Seconds of animation time played so far.
 * @property {number} delta Animation seconds added by the last step: 0 while paused.
 * @property {boolean} playing
 * @property {number} speed Playback rate; negative plays backwards.
 * @property {(dt: number) => void} step Advances by `dt` real seconds and notifies subscribers.
 * @property {(time: number) => void} seek Jumps to `time` without notifying.
 * @property {(listener: (clock: AnimationClock) => void) => () => void} subscribe Calls
 *   `listener` after every step; returns a function that unsubscribes.
 */

/**
 * A clock that turns real time into animation time. Plain JavaScript; `useAnimationClock`
 * drives one from `requestAnimationFrame`. `step` is allocation-free.
 * @param {{ playing?: boolean, speed?: number }} [options]
 * @returns {AnimationClock}
 */
export function createAnimationClock({ playing = true, speed = 1 } = {}) {
  /** @type {((clock: AnimationClock) => void)[]} */
  let listeners = [];
  /** @type {AnimationClock} */
  const clock = {
    time: 0,
    delta: 0,
    playing,
    speed,
    step(dt) {
      clock.delta = clock.playing ? dt * clock.speed : 0;
      clock.time += clock.delta;
      for (let i = 0; i < listeners.length; i++) listeners[i](clock);
    },
    seek(time) {
      clock.time = time;
    },
    subscribe(listener) {
      listeners = [...listeners, listener];
      return () => {
        listeners = listeners.filter((l) => l !== listener);
      };
    },
  };
  return clock;
}

/**
 * An animation clock stepped once per `requestAnimationFrame` while the component is mounted.
 * The returned object is the same on every render and changes in place, so reading `clock.time`
 * in a subscriber or another frame loop never re-renders the component. Changing `playing` or
 * `speed` updates the clock without restarting it. Real time between frames is capped at
 * `maxDelta` seconds, so a hidden tab doesn't jump the animation when it returns.
 * @param {{ playing?: boolean, speed?: number, maxDelta?: number }} [options]
 * @returns {AnimationClock}
 */
export function useAnimationClock({ playing = true, speed = 1, maxDelta = 0.1 } = {}) {
  const [clock] = useState(() => createAnimationClock({ playing, speed }));

  useEffect(() => {
    clock.playing = playing;
    clock.speed = speed;
  }, [clock, playing, speed]);

  useEffect(() => {
    let last = -1;
    let frame = 0;
    /** @param {number} now */
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = last < 0 ? 0 : Math.min((now - last) / 1000, maxDelta);
      last = now;
      clock.step(dt);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clock, maxDelta]);

  return clock;
}
