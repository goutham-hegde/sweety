import { useState } from 'react';
import { Link } from 'react-router';
import useApiGet from '../hooks/useApiGet';
import { BAND_HIGH_ABOVE, BAND_LOW_BELOW, SLOTS, band } from '../constants';
import { formatLong, formatMonth } from '../utils/dates';
import Loading from './Loading';
import FieldError from './FieldError';
import DayTable from './DayTable';
import { BAND_NAMES } from './Glucose';
import Chevron from './Chevron';

// Month graph for the Reports page: one bar per day from the lowest to the highest reading,
// a dot for the average, and the parts above 180 / below 70 in amber / rose. Clicking a bar shows
// that day's readings under the graph. Below it, the same month as a diary grid: every reading by
// slot and day.
// Starts on the month of `date`; the page remounts it (key) when the date changes.
// apiBase: '' for the patient's own data, '/doctor/patients/7' for a doctor. The chart lives at
// /reports/chart for patients but /doctor/patients/7/chart for doctors. readingsLink: date → URL.

const W = 1000;
const H = 300;
const PAD = { left: 40, right: 12, top: 18, bottom: 28 };

// Matches the palette in styles.css.
const COLORS = {
  zoneOut: '#ffffff', // above 180 and below 70
  zoneIn: '#e9f2eb', // 70–180
  zoneText: '#55685b',
  grid: 'rgba(23, 36, 28, 0.06)',
  bar: '#a9d4b6',
  barHigh: '#d98a1c',
  barLow: '#c8364b',
  avg: '#17241c',
  numHigh: '#8a4b06',
  numLow: '#9b1428',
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
      {[yHigh, yLow].map((yy) => (
        <line
          key={yy}
          x1={PAD.left}
          x2={right}
          y1={yy}
          y2={yy}
          stroke="#9db5a5"
          strokeDasharray="3 3"
        />
      ))}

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
        const bx = x(i) - 5;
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
                <rect x={bx} y={top} width={10} height={barH} rx={3} />
              </clipPath>
              <g clipPath={`url(#${clipId})`}>
                <rect x={bx} y={top} width={10} height={barH} fill={COLORS.bar} />
                {d.max > BAND_HIGH_ABOVE && (
                  <rect
                    x={bx}
                    y={top}
                    width={10}
                    height={Math.min(yHigh, bottom) - top}
                    fill={COLORS.barHigh}
                  />
                )}
                {d.min < BAND_LOW_BELOW && (
                  <rect
                    x={bx}
                    y={Math.max(yLow, top)}
                    width={10}
                    height={bottom + 2 - Math.max(yLow, top)}
                    fill={COLORS.barLow}
                  />
                )}
              </g>
              {d.max > BAND_HIGH_ABOVE && (
                <text
                  className="chart-num"
                  x={x(i)}
                  y={top - 6}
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
                  y={bottom + 14}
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
        {swatch({ background: COLORS.barHigh }, 'bar')}
        {swatch({ background: COLORS.barLow }, 'bar')}Part outside {BAND_LOW_BELOW}–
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
        {swatch({ background: COLORS.zoneOut, borderColor: '#9db5a5' }, 'zone')}High &gt;{' '}
        {BAND_HIGH_ABOVE} or low &lt; {BAND_LOW_BELOW}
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
  return (
    <>
      <h3>{formatLong(date)}</h3>
      <DayTable readings={data.readings} />
      <Link className="chart-day-link" to={readingsLink(date)}>
        Open in Readings →
      </Link>
    </>
  );
}

// The month as the diary grid: one column per day, one row per slot, each reading coloured by band,
// with the day's average underneath. The highlighted column is the chosen day (or the page's date).
// Clicking a day number picks that day, like clicking its bar.
function MonthGrid({ days, readings, highlight, onSelect }) {
  const byDay = {};
  for (const r of readings) (byDay[r.date] ??= {})[r.slot] = r.value;
  return (
    <div className="month-grid-scroll">
      <table className="month-grid">
        <thead>
          <tr>
            <td />
            {days.map((d) => {
              const n = Number(d.date.slice(8));
              const on = d.date === highlight;
              return (
                <th key={d.date} scope="col" className={on ? 'on' : undefined}>
                  {d.count > 0 ? (
                    <button
                      type="button"
                      onClick={() => onSelect(d.date)}
                      aria-pressed={on}
                      aria-label={formatLong(d.date)}
                    >
                      {n}
                    </button>
                  ) : (
                    n
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {SLOTS.map((s) => (
            <tr key={s.key}>
              <th scope="row">{s.label}</th>
              {days.map((d) => {
                const v = byDay[d.date]?.[s.key];
                const on = d.date === highlight ? ' on' : '';
                if (v == null) return <td key={d.date} className={`cell none${on}`} />;
                const b = band(v);
                return (
                  <td key={d.date} className={`cell ${b}${on}`}>
                    {v}
                    {b !== 'ok' && <span className="visually-hidden"> {BAND_NAMES[b]}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="avg-row">
            <th scope="row">Average</th>
            {days.map((d) => (
              <td key={d.date}>{d.count > 0 ? Math.round(d.avg) : ''}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// The last day of a 'YYYY-MM' month, as 'YYYY-MM-DD'.
function lastDayOf(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export default function MonthChart({ date, today, apiBase = '', readingsLink }) {
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(date.slice(0, 7));
  const [selected, setSelected] = useState(null);
  const chartPath = apiBase ? `${apiBase}/chart` : '/reports/chart';
  const { data, error, loading } = useApiGet(`${chartPath}?month=${month}`);
  const monthReadings = useApiGet(`${apiBase}/readings?from=${month}-01&to=${lastDayOf(month)}`);

  const goTo = (m) => {
    setMonth(m);
    setSelected(null);
  };
  const hasReadings = data?.days.some((d) => d.count > 0);
  const title = month === thisMonth ? 'This month' : formatMonth(`${month}-01`);
  const highlight = selected ?? (date.startsWith(month) ? date : null);

  return (
    <>
      <section className="panel month-chart-card" aria-labelledby="chart-title">
        <div className="chart-head">
          <h2 id="chart-title">{title}</h2>
          <div className="chart-month-nav">
            <button
              type="button"
              className="btn btn-ghost date-step"
              onClick={() => goTo(addMonths(month, -1))}
              aria-label="Previous month"
              title="Previous month"
            >
              <Chevron dir="left" />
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
              <Chevron dir="right" />
            </button>
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <FieldError id="chart-error" message={error} />
        ) : (
          <>
            <div className="chart-scroll">
              <Chart days={data.days} selected={selected} onSelect={setSelected} />
            </div>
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

      {data && hasReadings && (
        <section className="panel" aria-labelledby="grid-title">
          <h2 id="grid-title">{title} by slot</h2>
          {monthReadings.loading ? (
            <Loading />
          ) : monthReadings.error ? (
            <FieldError id="grid-error" message={monthReadings.error} />
          ) : (
            <MonthGrid
              days={data.days}
              readings={monthReadings.data.readings}
              highlight={highlight}
              onSelect={setSelected}
            />
          )}
        </section>
      )}
    </>
  );
}
