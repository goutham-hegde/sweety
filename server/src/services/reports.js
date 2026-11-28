const pool = require('../db/pool');
const { getReportRanges } = require('../utils/dates');
const { listReadings } = require('./readings');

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
async function getReport(userId, date) {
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

module.exports = { getReport };
