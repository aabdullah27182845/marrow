import { Profiler, act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Renders `element` into a detached container inside a `Profiler`, and counts React commits.
 * @param {import('react').ReactElement} element
 */
export function render(element) {
  const root = createRoot(document.createElement('div'));
  const stats = { commits: 0 };
  const wrap = (el) =>
    createElement(Profiler, { id: 'test', onRender: () => (stats.commits += 1) }, el);
  act(() => root.render(wrap(element)));
  return {
    stats,
    rerender: (next) => act(() => root.render(wrap(next))),
    unmount: () => act(() => root.unmount()),
  };
}

/** Captures a hook's return value from inside a component. */
export function probe(useHook) {
  const seen = [];
  function Probe(props) {
    seen.push(useHook(props));
    return null;
  }
  return { Probe, seen };
}
