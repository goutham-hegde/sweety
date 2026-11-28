// Dates travel through the app as plain 'YYYY-MM-DD' strings (see db/pool.js).
// Strings in this format compare correctly with < and >, so no Date objects are needed for that.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year, month) {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

// True only for real calendar dates: '2026-02-29' and '2026-13-01' are false.
function isValidDate(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  // Year 0000 does not exist in Postgres (or the Gregorian calendar).
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

// Today's date as 'YYYY-MM-DD' in the given IANA timezone, e.g. 'Asia/Kolkata'.
function todayIn(timeZone, now = new Date()) {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

// '2026-11-28' + 1 → '2026-11-29'. Uses UTC so daylight-saving changes can't shift the day.
function addDays(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return d.toISOString().slice(0, 10);
}

const pad = (n, width = 2) => String(n).padStart(width, '0');
const format = (year, month, day) => `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

// The three report windows for a 'YYYY-MM-DD' date, each as an inclusive [from, to] pair:
//   daily         that day
//   monthToDate   the 1st of that month up to that day
//   previousMonth the whole calendar month before it
// getReportRanges('2026-10-15') →
//   { daily: ['2026-10-15', '2026-10-15'], monthToDate: ['2026-10-01', '2026-10-15'],
//     previousMonth: ['2026-09-01', '2026-09-30'] }
function getReportRanges(date) {
  const [year, month] = date.split('-').map(Number);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return {
    daily: [date, date],
    monthToDate: [format(year, month, 1), date],
    previousMonth: [
      format(prevYear, prevMonth, 1),
      format(prevYear, prevMonth, daysInMonth(prevYear, prevMonth)),
    ],
  };
}

module.exports = { isValidDate, todayIn, addDays, daysInMonth, isLeapYear, getReportRanges };
