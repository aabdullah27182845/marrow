import { useEffect, useRef, useState } from 'react';
import { ClipPanel } from './ClipPanel.jsx';
import { IKPanel } from './IKPanel.jsx';
import { createViewport } from './viewport.js';

const MODES = [
  { id: 'clip', label: 'Clips' },
  { id: 'ik', label: 'IK' },
];

export default function App() {
  const canvasRef = useRef(null);
  const viewportRef = useRef(null);
  const timeLabelRef = useRef(null);
  const scrubRef = useRef(null);
  const statusRef = useRef(null);
  const [mode, setMode] = useState(() => (window.location.hash === '#ik' ? 'ik' : 'clip'));
  // Null until the viewport exists; the panels write into its settings when they mount.
  const [ik, setIK] = useState(null);
  const [showMesh, setShowMesh] = useState(true);
  const [showBones, setShowBones] = useState(true);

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
      onReached(reached) {
        if (!statusRef.current || statusRef.current.dataset.reached === String(reached)) return;
        statusRef.current.textContent = reached ? 'Target reached' : 'Target not reached';
        statusRef.current.dataset.reached = String(reached);
      },
    });
    viewportRef.current = viewport;
    setIK({ ...viewport.settings.ik });
    return () => viewport.dispose();
  }, []);

  useEffect(() => {
    Object.assign(viewportRef.current.settings, { mode, showMesh, showBones });
    window.history.replaceState(null, '', mode === 'ik' ? '#ik' : window.location.pathname);
  }, [mode, showMesh, showBones]);

  useEffect(() => {
    if (ik) Object.assign(viewportRef.current.settings.ik, ik);
  }, [ik]);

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

        {ik && (
          <>
            <div hidden={mode !== 'clip'}>
              <ClipPanel
                viewportRef={viewportRef}
                timeLabelRef={timeLabelRef}
                scrubRef={scrubRef}
              />
            </div>
            <div hidden={mode !== 'ik'}>
              <IKPanel
                settings={ik}
                onChange={(patch) => setIK((s) => ({ ...s, ...patch }))}
                statusRef={statusRef}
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
