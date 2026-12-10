import { CONSTRAINTS, SOLVERS } from './ik-demo.js';

const DEGREES = 180 / Math.PI;

/**
 * Controls for the IK demo. `statusRef` is filled in by the viewport loop, not by React.
 * @param {{
 *   settings: import('./ik-demo.js').IKSettings & { animate: boolean },
 *   onChange: (patch: object) => void,
 *   statusRef: import('react').RefObject<HTMLParagraphElement>,
 * }} props
 */
export function IKPanel({ settings, onChange, statusRef }) {
  const { solver } = settings;
  const iterative = solver === 'ccd' || solver === 'fabrik';
  return (
    <section>
      <h2>Inverse kinematics</h2>
      <p className="meta">Drag the sphere with the arrows to move the target.</p>
      <label className="row">
        Solver
        <select value={solver} onChange={(e) => onChange({ solver: e.target.value })}>
          {SOLVERS.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {iterative && (
        <>
          <label className="row">
            Constraints
            <select
              value={settings.constraints}
              onChange={(e) => onChange({ constraints: e.target.value })}
            >
              {CONSTRAINTS.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="row">
            Iterations <output>{settings.iterations}</output>
            <input
              type="range"
              min="1"
              max="40"
              step="1"
              value={settings.iterations}
              onChange={(e) => onChange({ iterations: Number(e.target.value) })}
            />
          </label>
        </>
      )}

      {solver === 'two-bone' && (
        <label className="check">
          <input
            type="checkbox"
            checked={settings.usePole}
            onChange={(e) => onChange({ usePole: e.target.checked })}
          />
          Pole target (blue sphere)
        </label>
      )}

      {solver === 'look-at' && (
        <label className="row">
          Max angle <output>{Math.round(settings.maxAngle * DEGREES)}°</output>
          <input
            type="range"
            min="0"
            max={Math.PI}
            step="0.01"
            value={settings.maxAngle}
            onChange={(e) => onChange({ maxAngle: Number(e.target.value) })}
          />
        </label>
      )}

      <label className="row">
        Weight <output>{settings.weight.toFixed(2)}</output>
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
          checked={settings.animate}
          onChange={(e) => onChange({ animate: e.target.checked })}
        />
        Animate target
      </label>
      <p ref={statusRef} className="status">
        …
      </p>
    </section>
  );
}
