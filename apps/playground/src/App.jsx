import { useEffect, useRef, useState } from 'react';
import { useAnimationClock } from '@marrowjs/react';
import { BlendPanel } from './BlendPanel.jsx';
import { ClipPanel } from './ClipPanel.jsx';
import { IKPanel } from './IKPanel.jsx';
import { RetargetPanel } from './RetargetPanel.jsx';
import { createViewport } from './viewport.js';

const MODES = [
  { id: 'clip', label: 'Clips' },
  { id: 'ik', label: 'IK' },
  { id: 'blend', label: 'Blending' },
  { id: 'retarget', label: 'Retarget' },
];

function initialMode() {
  const hash = window.location.hash.slice(1);
  return MODES.some((m) => m.id === hash) ? hash : 'clip';
}

/** Writes a status line, touching the DOM only when the text changes. */
function setStatus(element, text, tone) {
  if (!element || element.textContent === text) return;
  element.textContent = text;
  element.dataset.tone = tone;
}

function describeMachine({ state, previous, weight }) {
  if (!previous) return `State: ${state}`;
  return `Fading ${previous} → ${state} (${Math.round(weight * 100)}%)`;
}

export default function App() {
  const canvasRef = useRef(null);
  const viewportRef = useRef(null);
  const timeLabelRef = useRef(null);
  const scrubRef = useRef(null);
  const ikStatusRef = useRef(null);
  const blendStatusRef = useRef(null);
  const [mode, setMode] = useState(initialMode);
  // Null until the viewport exists; the panels write into its settings when they mount.
  const [demos, setDemos] = useState(null);
  const [showMesh, setShowMesh] = useState(true);
  const [showBones, setShowBones] = useState(true);
  const clock = useAnimationClock();

  useEffect(() => {
    const viewport = createViewport(canvasRef.current, {
      onFrame(time, duration) {
        if (timeLabelRef.current) {
          timeLabelRef.current.textContent = `${time.toFixed(2)} / ${duration.toFixed(2)} s`;
        }
        if (scrubRef.current && document.activeElement !== scrubRef.current) {
          scrubRef.current.max = String(duration);
          scrubRef.current.value = String(time);
        }
      },
      onStatus(demo, status) {
        if (demo === 'ik') {
          const text = status ? 'Target reached' : 'Target not reached';
          setStatus(ikStatusRef.current, text, status ? 'good' : 'bad');
        } else if (demo === 'blend') {
          setStatus(blendStatusRef.current, describeMachine(status), 'neutral');
        }
      },
    });
    viewportRef.current = viewport;
    const stop = clock.subscribe(({ delta }) => viewport.frame(delta));
    setDemos({
      ik: { ...viewport.settings.ik },
      blend: { ...viewport.settings.blend },
      retarget: { ...viewport.settings.retarget },
    });
    return () => {
      stop();
      viewport.dispose();
    };
  }, [clock]);

  useEffect(() => {
    Object.assign(viewportRef.current.settings, { mode, showMesh, showBones });
    const url = mode === 'clip' ? window.location.pathname : `#${mode}`;
    window.history.replaceState(null, '', url);
  }, [mode, showMesh, showBones]);

  useEffect(() => {
    if (!demos) return;
    Object.assign(viewportRef.current.settings.ik, demos.ik);
    Object.assign(viewportRef.current.settings.blend, demos.blend);
    Object.assign(viewportRef.current.settings.retarget, demos.retarget);
  }, [demos]);

  const change = (demo) => (patch) => setDemos((d) => ({ ...d, [demo]: { ...d[demo], ...patch } }));

  return (
    <div className="app">
      <canvas ref={canvasRef} className="viewport" />
      <aside className="panel">
        <header>
          <h1>Marrow</h1>
          <p className="subtitle">playground</p>
        </header>

        <div className="tabs" role="tablist">
          {MODES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {demos && (
          <>
            <div hidden={mode !== 'clip'}>
              <ClipPanel
                viewportRef={viewportRef}
                timeLabelRef={timeLabelRef}
                scrubRef={scrubRef}
              />
            </div>
            <div hidden={mode !== 'ik'}>
              <IKPanel settings={demos.ik} onChange={change('ik')} statusRef={ikStatusRef} />
            </div>
            <div hidden={mode !== 'blend'}>
              <BlendPanel
                settings={demos.blend}
                clipNames={viewportRef.current.demoClips}
                onChange={change('blend')}
                statusRef={blendStatusRef}
              />
            </div>
            <div hidden={mode !== 'retarget'}>
              <RetargetPanel
                settings={demos.retarget}
                clipNames={viewportRef.current.demoClips}
                boneMap={viewportRef.current.boneMap}
                onChange={change('retarget')}
              />
            </div>
          </>
        )}

        <section>
          <h2>Display</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={showMesh}
              onChange={(e) => setShowMesh(e.target.checked)}
            />
            Mesh
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={showBones}
              onChange={(e) => setShowBones(e.target.checked)}
            />
            Bones
          </label>
        </section>
      </aside>
    </div>
  );
}
