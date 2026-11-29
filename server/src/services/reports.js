const pool = require('../db/pool');
const { getReportRanges, daysInMonth } = require('../utils/dates');
const { listReadings } = require('./readings');
const { cached } = require('./cache');

const RANGE_NAMES = ['daily', 'monthToDate', 'previousMonth'];

// pg returns COUNT (bigint) and ROUND(...) (numeric) as strings, to avoid losing precision.
// Both are small here, so plain numbers are safe.
function toSummary([from, to], row) {
  const count = Number(row.count);
  return {
    from,
    to,
    count,
    // With no readings there is no min/max/average: null, not 0, so the UI can show an empty state.
    min: count ? row.min : null,
    max: count ? row.max : null,
    avg: count ? Number(row.avg) : null,
  };
}

// The three summaries for `date`, plus that day's readings in slot order.
async function computeReport(userId, date) {
  const ranges = getReportRanges(date);

  // One query for all three ranges. The LEFT JOIN keeps a row (count 0) for an empty range.
  const { rows } = await pool.query(
    `SELECT r.name,
            COUNT(x.id)                       AS count,
            MIN(x.value)                      AS min,
            MAX(x.value)                      AS max,
            ROUND(AVG(x.value)::numeric, 1)   AS avg
       FROM (VALUES ('daily',         $2::date, $3::date),
                    ('monthToDate',   $4::date, $5::date),
                    ('previousMonth', $6::date, $7::date)) AS r(name, from_date, to_date)
       LEFT JOIN readings x
              ON x.user_id = $1
             AND x.reading_date BETWEEN r.from_date AND r.to_date
      GROUP BY r.name`,
    [userId, ...ranges.daily, ...ranges.monthToDate, ...ranges.previousMonth],
  );
  const byName = Object.fromEntries(rows.map((row) => [row.name, row]));

  const report = { date };
  for (const name of RANGE_NAMES) report[name] = toSummary(ranges[name], byName[name]);
  report.readings = await listReadings(userId, { from: date, to: date });
  return report;
}

// Per-day numbers for a line chart of one month ('YYYY-MM'): every day of the month is listed,
// with count 0 and nulls on days without readings, so the chart can show gaps.
async function computeChart(userId, month) {
  const [year, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const last = `${month}-${String(daysInMonth(year, m)).padStart(2, '0')}`;

  const { rows } = await pool.query(
    `SELECT d::date                          AS date,
            COUNT(x.id)                      AS count,
            MIN(x.value)                     AS min,
            MAX(x.value)                     AS max,
            ROUND(AVG(x.value)::numeric, 1)  AS avg
       FROM generate_series($2::date, $3::date, interval '1 day') AS d
       LEFT JOIN readings x
              ON x.user_id = $1
             AND x.reading_date = d::date
      GROUP BY d
      ORDER BY d`,
    [userId, first, last],
  );

  return {
    month,
    days: rows.map((row) => {
      const { count, min, max, avg } = toSummary([row.date, row.date], row);
      return { date: row.date, count, min, max, avg };
    }),
  };
}

// Both are cached in Redis per user, and cleared when the user's readings change (see cache.js).
const getReport = (userId, date) =>
  cached(userId, `report:${date}`, () => computeReport(userId, date));
const getChart = (userId, month) =>
  cached(userId, `chart:${month}`, () => computeChart(userId, month));

module.exports = { getReport, getChart };
