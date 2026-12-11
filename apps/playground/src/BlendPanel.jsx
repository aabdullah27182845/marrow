import { DEMOS, MAX_SPEED, TREE_THRESHOLDS } from './blend-demo.js';

const LABELS = { idle: 'Idle', walk: 'Walk', run: 'Run', wave: 'Wave' };

/**
 * Controls for the blending demos. `statusRef` is filled in by the viewport loop, not by React.
 * @param {{
 *   settings: import('./blend-demo.js').BlendSettings,
 *   clipNames: string[],
 *   onChange: (patch: object) => void,
 *   statusRef: import('react').RefObject<HTMLParagraphElement>,
 * }} props
 */
export function BlendPanel({ settings, clipNames, onChange, statusRef }) {
  const { demo } = settings;
  const clipSelect = (key, label) => (
    <label className="row">
      {label}
      <select value={settings[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
        {clipNames.map((name) => (
          <option key={name} value={name}>
            {LABELS[name] ?? name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section>
      <h2>Blending</h2>
      <label className="row">
        Demo
        <select value={demo} onChange={(e) => onChange({ demo: e.target.value })}>
          {DEMOS.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {demo === 'two-clip' && (
        <>
          {clipSelect('clipA', 'Clip A')}
          {clipSelect('clipB', 'Clip B')}
          <label className="row">
            Blend <output>{Math.round(settings.weight * 100)}% B</output>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.weight}
              onChange={(e) => onChange({ weight: Number(e.target.value) })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={settings.upperBodyOnly}
              onChange={(e) => onChange({ upperBodyOnly: e.target.checked })}
            />
            Clip B on the upper body only (mask)
          </label>
        </>
      )}

      {demo !== 'two-clip' && (
        <label className="row">
          Speed <output>{settings.speed.toFixed(2)} m/s</output>
          <input
            type="range"
            min="0"
            max={MAX_SPEED}
            step="0.05"
            value={settings.speed}
            onChange={(e) => onChange({ speed: Number(e.target.value) })}
          />
        </label>
      )}
      {demo === 'tree' && (
        <p className="meta">
          Idle at {TREE_THRESHOLDS[0]}, walk at {TREE_THRESHOLDS[1]} and run at {TREE_THRESHOLDS[2]}{' '}
          m/s, played in step.
        </p>
      )}
      {demo === 'machine' && (
        <>
          <button
            type="button"
            onClick={() => onChange({ waveRequests: settings.waveRequests + 1 })}
          >
            Wave
          </button>
          <p className="meta">
            Idle and moving cross-fade on speed. Waving plays once from idle, then returns.
          </p>
          <p ref={statusRef} className="status">
            …
          </p>
        </>
      )}
    </section>
  );
}
