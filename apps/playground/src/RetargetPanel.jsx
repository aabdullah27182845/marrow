const LABELS = { idle: 'Idle', walk: 'Walk', run: 'Run', wave: 'Wave' };

/**
 * Controls for the retargeting demo.
 * @param {{
 *   settings: import('./retarget-demo.js').RetargetSettings,
 *   clipNames: string[],
 *   boneMap: Record<string, string>,
 *   onChange: (patch: object) => void,
 * }} props
 */
export function RetargetPanel({ settings, clipNames, boneMap, onChange }) {
  const pairs = Object.entries(boneMap);
  return (
    <section>
      <h2>Retargeting</h2>
      <p className="meta">
        The left character plays a clip authored for it. The right one has longer legs, a shorter
        torso, Mixamo bone names and different rest rotations.
      </p>
      <label className="row">
        Clip
        <select value={settings.clip} onChange={(e) => onChange({ clip: e.target.value })}>
          {clipNames.map((name) => (
            <option key={name} value={name}>
              {LABELS[name] ?? name}
            </option>
          ))}
        </select>
      </label>
      <label className="row">
        Speed <output>{settings.speed.toFixed(2)}×</output>
        <input
          type="range"
          min="0"
          max="2"
          step="0.05"
          value={settings.speed}
          onChange={(e) => onChange({ speed: Number(e.target.value) })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.naive}
          onChange={(e) => onChange({ naive: e.target.checked })}
        />
        Copy rotations directly (no retargeting)
      </label>
      <details>
        <summary className="meta">{pairs.length} bones matched by name</summary>
        <ul className="bone-map">
          {pairs.map(([source, target]) => (
            <li key={source}>
              {source} → {target}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
