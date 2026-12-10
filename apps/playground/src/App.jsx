import { useEffect, useRef, useState } from 'react';
import { loadGLTF } from '@marrow/gltf';
import { createViewport } from './viewport.js';

const SAMPLE_URL = `${import.meta.env.BASE_URL}tentacle.glb`;

async function readAsset(source) {
  const bytes = source instanceof File ? await source.arrayBuffer() : await fetchBytes(source);
  return loadGLTF(bytes);
}

async function fetchBytes(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not fetch ${url} (${response.status})`);
  return response.arrayBuffer();
}

export default function App() {
  const canvasRef = useRef(null);
  const viewportRef = useRef(null);
  const timeLabelRef = useRef(null);
  const scrubRef = useRef(null);
  const [asset, setAsset] = useState(null);
  const [assetName, setAssetName] = useState('tentacle.glb');
  const [error, setError] = useState('');
  const [clipIndex, setClipIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const [showMesh, setShowMesh] = useState(true);
  const [showBones, setShowBones] = useState(true);

  useEffect(() => {
    const viewport = createViewport(canvasRef.current, (time, duration) => {
      if (timeLabelRef.current) {
        timeLabelRef.current.textContent = `${time.toFixed(2)} / ${duration.toFixed(2)} s`;
      }
      if (scrubRef.current && document.activeElement !== scrubRef.current) {
        scrubRef.current.max = String(duration);
        scrubRef.current.value = String(time);
      }
    });
    viewportRef.current = viewport;
    return () => viewport.dispose();
  }, []);

  useEffect(() => {
    let cancelled = false;
    readAsset(SAMPLE_URL)
      .then((loaded) => !cancelled && setAsset(loaded))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (asset) viewportRef.current?.setAsset(asset);
  }, [asset]);

  useEffect(() => {
    Object.assign(viewportRef.current.settings, {
      clipIndex,
      playing,
      speed,
      loop,
      showMesh,
      showBones,
    });
  }, [clipIndex, playing, speed, loop, showMesh, showBones]);

  async function openFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const loaded = await readAsset(file);
      setError('');
      setClipIndex(0);
      setAssetName(file.name);
      setAsset(loaded);
    } catch (e) {
      setError(`${file.name}: ${e.message}`);
    }
  }

  const skeleton = asset?.skeletons[0];
  const clips = asset?.clips ?? [];

  return (
    <div className="app">
      <canvas ref={canvasRef} className="viewport" />
      <aside className="panel">
        <header>
          <h1>Marrow</h1>
          <p className="subtitle">playground</p>
        </header>

        <section>
          <h2>Asset</h2>
          <p className="asset-name">{assetName}</p>
          {skeleton && (
            <p className="meta">
              {skeleton.boneCount} bones · {clips.length} clip{clips.length === 1 ? '' : 's'}
            </p>
          )}
          <label className="file">
            Open .glb or .gltf
            <input type="file" accept=".glb,.gltf" onChange={openFile} />
          </label>
          {error && <p className="error">{error}</p>}
        </section>

        <section>
          <h2>Clip</h2>
          <select
            value={clipIndex}
            onChange={(e) => setClipIndex(Number(e.target.value))}
            disabled={clips.length === 0}
          >
            {clips.length === 0 && <option value={0}>No clips</option>}
            {clips.map((clip, i) => (
              <option key={i} value={i}>
                {clip.name || `Clip ${i + 1}`} ({clip.duration.toFixed(2)} s)
              </option>
            ))}
          </select>
          <div className="transport">
            <button type="button" onClick={() => setPlaying((p) => !p)}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <span ref={timeLabelRef} className="time">
              0.00 / 0.00 s
            </span>
          </div>
          <input
            ref={scrubRef}
            className="scrub"
            type="range"
            min="0"
            max="1"
            step="0.001"
            defaultValue="0"
            aria-label="Time"
            onInput={(e) => viewportRef.current.seek(Number(e.target.value))}
          />
          <label className="row">
            Speed <output>{speed.toFixed(2)}×</output>
            <input
              type="range"
              min="0"
              max="3"
              step="0.05"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
            Loop
          </label>
        </section>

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
