import { band, BAND_LOW_BELOW, BAND_HIGH_ABOVE } from '../constants';

const BAND_NAMES = { low: 'Low', ok: 'In range', high: 'High' };

// A glucose value as a coloured pill. The band name is there for screen readers,
// so the meaning doesn't depend on colour alone.
export function ValuePill({ value }) {
  const b = band(value);
  return (
    <span className={`pill ${b}`}>
      {value}
      <span className="visually-hidden"> mg/dl, {BAND_NAMES[b]}</span>
    </span>
  );
}

export function Legend() {
  return (
    <div className="legend" aria-label="Colour legend">
      <span className="pill low">Low &lt; {BAND_LOW_BELOW}</span>
      <span className="pill ok">
        In range {BAND_LOW_BELOW}–{BAND_HIGH_ABOVE}
      </span>
      <span className="pill high">High &gt; {BAND_HIGH_ABOVE}</span>
    </div>
  );
}
