import { BAND_HIGH_ABOVE, BAND_LOW_BELOW, band } from '../constants';

export const BAND_NAMES = { low: 'Low', ok: 'In range', high: 'High' };

// The H / L flag next to an out-of-range value (nothing for in range).
export function Flag({ value }) {
  const b = band(value);
  if (b === 'ok') return null;
  return (
    <span className={`flag ${b}`} aria-hidden="true">
      {b === 'high' ? 'H' : 'L'}
    </span>
  );
}

// A glucose value as a number with its H / L flag. The unit and band name are spelled out for
// screen readers, so the meaning never depends on colour alone.
export function Value({ value }) {
  const b = band(value);
  return (
    <span className={`value ${b}`}>
      <span className="value-num">{value}</span>
      <Flag value={value} />
      <span className="visually-hidden"> mg/dl, {BAND_NAMES[b]}</span>
    </span>
  );
}

// A dot plus the band's name ("In range", "High", "Low").
export function BandState({ value }) {
  const b = band(value);
  return <span className={`band-state ${b}`}>{BAND_NAMES[b]}</span>;
}

// Where a value sits against the 70–180 range: a track with the range shaded and a marker.
// Decorative: the number and flag beside it carry the meaning.
const GAUGE_MIN = 40;
const GAUGE_MAX = 300;
const pct = (v) =>
  ((Math.min(Math.max(v, GAUGE_MIN), GAUGE_MAX) - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 100;

export function RangeGauge({ value }) {
  return (
    <span className="gauge" aria-hidden="true">
      <span
        className="gauge-range"
        style={{
          left: `${pct(BAND_LOW_BELOW)}%`,
          width: `${pct(BAND_HIGH_ABOVE) - pct(BAND_LOW_BELOW)}%`,
        }}
      />
      <span className={`gauge-mark ${band(value)}`} style={{ left: `${pct(value)}%` }} />
    </span>
  );
}

export function Legend() {
  return (
    <div className="legend" aria-label="Colour legend">
      <span>
        <span className="flag low" aria-hidden="true">
          L
        </span>
        Low &lt; {BAND_LOW_BELOW}
      </span>
      <span>
        <span className="legend-range" aria-hidden="true" />
        In range {BAND_LOW_BELOW}–{BAND_HIGH_ABOVE}
      </span>
      <span>
        <span className="flag high" aria-hidden="true">
          H
        </span>
        High &gt; {BAND_HIGH_ABOVE}
      </span>
    </div>
  );
}
