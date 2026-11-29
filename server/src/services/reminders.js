// The daily reminder: every patient with fewer than 4 readings on a day gets one log line.
// The BullMQ worker (src/worker.js) runs it every evening; this file only knows the database.
const pool = require('../db/pool');
const { MAX_READINGS_PER_DAY } = require('../constants');

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-11-29' → 'Sun, 29 Nov 2026' (the same format the web app uses)
function formatLong(date) {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]} ${y}`;
}

// Patients with fewer than 4 readings on `date`, including those with none, in id order.
async function patientsMissingReadings(date) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, COUNT(r.id)::int AS count
       FROM users u
       LEFT JOIN readings r
              ON r.user_id = u.id
             AND r.reading_date = $1
      WHERE u.role = 'patient'
      GROUP BY u.id
     HAVING COUNT(r.id) < $2
      ORDER BY u.id`,
    [date, MAX_READINGS_PER_DAY],
  );
  return rows;
}

// "Reminder for Sweety: 2 readings missing on Sun, 29 Nov 2026."
function reminderLine({ name, count }, date) {
  const missing = MAX_READINGS_PER_DAY - count;
  return `Reminder for ${name}: ${missing} ${missing === 1 ? 'reading' : 'readings'} missing on ${formatLong(date)}.`;
}

// Logs one line per patient and returns the lines (the job's result).
async function runReminders(date, log = console.log) {
  const lines = (await patientsMissingReadings(date)).map((p) => reminderLine(p, date));
  for (const line of lines) log(line);
  return lines;
}

module.exports = { patientsMissingReadings, reminderLine, runReminders, formatLong };
