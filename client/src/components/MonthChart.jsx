import { useState } from 'react';
import { Link } from 'react-router';
import useApiGet from '../hooks/useApiGet';
import { BAND_HIGH_ABOVE, BAND_LOW_BELOW, SLOTS } from '../constants';
import { formatLong, formatMonth } from '../utils/dates';
import Loading from './Loading';
import FieldError from './FieldError';
import { ValuePill } from './Glucose';

// Month graph for the Reports page: one bar per day from the lowest to the highest reading,
// a dot for the average, and the parts outside 70–180 in red. Clicking a bar shows that day's
// readings under the graph.
// Starts on the month of `date`; the page remounts it (key) when the date changes.
// apiBase: '' for the patient's own data, '/doctor/patients/7' for a doctor. The chart lives at
// /reports/chart for patients but /doctor/patients/7/chart for doctors. readingsLink: date → URL.

const W = 640;
const H = 250;
const PAD = { left: 38, right: 10, top: 16, bottom: 26 };

const COLORS = {
  zoneOut: '#dfe3e6', // above 180 and below 70
  zoneIn: '#f3f5f6', // 70–180
  zoneText: '#5f6e78',
  grid: 'rgba(0, 0, 0, 0.05)',
  bar: '#bfd3fb',
  barOut: '#dc2626',
  avg: '#1d4ed8',
  numHigh: '#a15c07',
  numLow: '#b42318',
};

// 'YYYY-MM' ± n months
function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

// The y range always shows 40–280, and grows when a value doesn't fit (leaving room for its label).
function yRange(days) {
  const withData = days.filter((d) => d.count > 0);
  const lo = Math.min(...withData.map((d) => d.min), Infinity);
  const hi = Math.max(...withData.map((d) => d.max), -Infinity);
  const min = Math.max(0, Math.min(40, Math.floor((lo - 20) / 10) * 10));
  const max = Math.max(280, Math.ceil((hi + 30) / 50) * 50);
  return [min, max];
}

// Runs of consecutive days that have readings: [[{ i, avg }, ...], ...].
// A day with no readings ends a run, so the line doesn't invent values across gaps.
function averageRuns(days) {
  const runs = [];
  let run = [];
  days.forEach((d, i) => {
    if (d.count > 0) run.push({ i, avg: d.avg });
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  });
  if (run.length) runs.push(run);
  return runs;
}

function Chart({ days, selected, onSelect }) {
  const [yMin, yMax] = yRange(days);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slotW = plotW / days.length;
  const x = (i) => PAD.left + (i + 0.5) * slotW;
  const y = (v) => PAD.top + ((yMax - v) * plotH) / (yMax - yMin);
  const step = yMax > 350 ? 100 : 50;
  const ticks = [];
  for (let t = Math.ceil((yMin + 1) / step) * step; t < yMax; t += step) ticks.push(t);

  const yHigh = y(BAND_HIGH_ABOVE);
  const yLow = y(BAND_LOW_BELOW);
  const right = W - PAD.right;

  return (
    <svg className="month-chart" viewBox={`0 0 ${W} ${H}`} width="100%">
      <rect x={PAD.left} y={PAD.top} width={plotW} height={yHigh - PAD.top} fill={COLORS.zoneOut} />
      <rect x={PAD.left} y={yHigh} width={plotW} height={yLow - yHigh} fill={COLORS.zoneIn} />
      <rect x={PAD.left} y={yLow} width={plotW} height={y(yMin) - yLow} fill={COLORS.zoneOut} />

      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={right} y1={y(t)} y2={y(t)} stroke={COLORS.grid} />
          <text className="chart-axis" x={PAD.left - 6} y={y(t) + 4} textAnchor="end">
            {t}
          </text>
        </g>
      ))}
      <text
        className="chart-zone"
        x={right - 6}
        y={PAD.top + 13}
        textAnchor="end"
        fill={COLORS.zoneText}
      >
        High
      </text>
      <text
        className="chart-zone"
        x={right - 6}
        y={yLow + 13}
        textAnchor="end"
        fill={COLORS.zoneText}
      >
        Low
      </text>

      {days.map((d, i) => {
        const dayNum = Number(d.date.slice(8));
        const label = (dayNum === 1 || dayNum % 5 === 0) && (
          <text className="chart-axis" x={x(i)} y={H - 8} textAnchor="middle">
            {dayNum}
          </text>
        );
        if (d.count === 0) return <g key={d.date}>{label}</g>;

        const top = y(d.max);
        const bottom = y(d.min);
        const barH = Math.max(2, bottom - top);
        const bx = x(i) - 4;
        const clipId = `bar-${d.date}`;
        const select = () => onSelect(d.date);
        return (
          <g key={d.date}>
            {label}
            <g
              className={`chart-day${selected === d.date ? ' selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-pressed={selected === d.date}
              aria-label={`${formatLong(d.date)}: lowest ${d.min}, highest ${d.max}, average ${d.avg}`}
              onClick={select}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  select();
                }
              }}
            >
              <rect
                className="chart-hit"
                x={x(i) - slotW / 2}
                y={PAD.top}
                width={slotW}
                height={plotH}
              />
              <clipPath id={clipId}>
                <rect x={bx} y={top} width={8} height={barH} rx={4} />
              </clipPath>
              <g clipPath={`url(#${clipId})`}>
                <rect x={bx} y={top} width={8} height={barH} fill={COLORS.bar} />
                {d.max > BAND_HIGH_ABOVE && (
                  <rect
                    x={bx}
                    y={top}
                    width={8}
                    height={Math.min(yHigh, bottom) - top}
                    fill={COLORS.barOut}
                  />
                )}
                {d.min < BAND_LOW_BELOW && (
                  <rect
                    x={bx}
                    y={Math.max(yLow, top)}
                    width={8}
                    height={bottom + 2 - Math.max(yLow, top)}
                    fill={COLORS.barOut}
                  />
                )}
              </g>
              {d.max > BAND_HIGH_ABOVE && (
                <text
                  className="chart-num"
                  x={x(i)}
                  y={top - 5}
                  textAnchor="middle"
                  fill={COLORS.numHigh}
                >
                  {d.max}
                </text>
              )}
              {d.min < BAND_LOW_BELOW && (
                <text
                  className="chart-num"
                  x={x(i)}
                  y={bottom + 12}
                  textAnchor="middle"
                  fill={COLORS.numLow}
                >
                  {d.min}
                </text>
              )}
            </g>
          </g>
        );
      })}

      {/* Average line (broken on days with no readings) and dots, on top of the bars.
          They ignore the mouse, so clicks reach the day underneath. */}
      <g pointerEvents="none">
        {averageRuns(days).map((run) => (
          <polyline
            key={run[0].i}
            points={run.map((p) => `${x(p.i)},${y(p.avg)}`).join(' ')}
            fill="none"
            stroke={COLORS.avg}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ))}
        {days.map(
          (d, i) =>
            d.count > 0 && (
              <circle
                key={d.date}
                cx={x(i)}
                cy={y(d.avg)}
                r={3.5}
                fill="#fff"
                stroke={COLORS.avg}
                strokeWidth={2}
              />
            ),
        )}
      </g>
    </svg>
  );
}

function ChartLegend() {
  const swatch = (style, cls = '') => (
    <i className={`chart-swatch ${cls}`} style={style} aria-hidden="true" />
  );
  return (
    <div className="chart-legend">
      <span>{swatch({ background: COLORS.bar }, 'bar')}Lowest to highest that day</span>
      <span>
        {swatch({ background: COLORS.barOut }, 'bar')}Part outside {BAND_LOW_BELOW}–
        {BAND_HIGH_ABOVE}
      </span>
      <span>
        <svg className="chart-swatch line" width="22" height="10" aria-hidden="true">
          <line x1="1" x2="21" y1="5" y2="5" stroke={COLORS.avg} strokeWidth="2" />
          <circle cx="11" cy="5" r="3.5" fill="#fff" stroke={COLORS.avg} strokeWidth="2" />
        </svg>
        Average
      </span>
      <span>
        {swatch({ background: COLORS.zoneOut }, 'zone')}High &gt; {BAND_HIGH_ABOVE} or low &lt;{' '}
        {BAND_LOW_BELOW}
      </span>
      <span>
        {swatch({ background: COLORS.zoneIn }, 'zone')}In range {BAND_LOW_BELOW}–{BAND_HIGH_ABOVE}
      </span>
    </div>
  );
}

function DayPanel({ date, apiBase, readingsLink }) {
  const { data, error, loading } = useApiGet(`${apiBase}/readings?date=${date}`);
  if (loading) return <Loading />;
  if (error) return <FieldError id="chart-day-error" message={error} />;
  const bySlot = Object.fromEntries(data.readings.map((r) => [r.slot, r]));
  return (
    <>
      <h3>{formatLong(date)}</h3>
      <ul className="chart-day-slots">
        {SLOTS.map((s) =>
          bySlot[s.key] ? (
            <li key={s.key}>
              <span className="chart-day-slot">{s.label}</span>
              <ValuePill value={bySlot[s.key].value} />
            </li>
          ) : (
            <li key={s.key} className="none">
              <span className="chart-day-slot">{s.label}</span>
              No reading
            </li>
          ),
        )}
      </ul>
      <Link className="chart-day-link" to={readingsLink(date)}>
        Open in Readings →
      </Link>
    </>
  );
}

export default function MonthChart({ date, today, apiBase = '', readingsLink }) {
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(date.slice(0, 7));
  const [selected, setSelected] = useState(null);
  const chartPath = apiBase ? `${apiBase}/chart` : '/reports/chart';
  const { data, error, loading } = useApiGet(`${chartPath}?month=${month}`);

  const goTo = (m) => {
    setMonth(m);
    setSelected(null);
  };
  const hasReadings = data?.days.some((d) => d.count > 0);

  return (
    <section className="card month-chart-card">
      <div className="chart-head">
        <h2>{month === thisMonth ? 'This month' : formatMonth(`${month}-01`)}</h2>
        <div className="chart-month-nav">
          <button
            type="button"
            className="btn btn-ghost date-step"
            onClick={() => goTo(addMonths(month, -1))}
            aria-label="Previous month"
            title="Previous month"
          >
            ‹
          </button>
          {month === thisMonth && <span>{formatMonth(`${month}-01`)}</span>}
          <button
            type="button"
            className="btn btn-ghost date-step"
            onClick={() => goTo(addMonths(month, 1))}
            disabled={month >= thisMonth}
            aria-label="Next month"
            title="Next month"
          >
            ›
          </button>
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <FieldError id="chart-error" message={error} />
      ) : (
        <>
          <Chart days={data.days} selected={selected} onSelect={setSelected} />
          <ChartLegend />
          <div className="chart-day-panel">
            {!hasReadings ? (
              <p className="hint">No readings in this month.</p>
            ) : selected ? (
              <DayPanel date={selected} apiBase={apiBase} readingsLink={readingsLink} />
            ) : (
              <p className="hint">Click a bar to see that day&apos;s readings.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
