// Dates are plain 'YYYY-MM-DD' strings everywhere, exactly as the API sends them.
// Formatting is done by hand from the numbers, so the browser's timezone can never shift a day.
import { APP_TIMEZONE } from '../constants';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const parts = (date) => date.split('-').map(Number);

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidDate(value) {
  if (typeof value !== 'string') return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = m.slice(1).map(Number);
  return y >= 1 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

// Today in the app's timezone (India), not the browser's.
export function today() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

// ('2026-11-30', 1) → '2026-12-01'. Done in UTC so DST never skips or repeats a day.
export function addDays(date, n) {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// '2026-11-28' → 'Sat, 28 Nov 2026'
export function formatLong(date) {
  const [y, m, d] = parts(date);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]} ${y}`;
}

// ('2026-11-01', '2026-11-28') → '1–28 Nov 2026'; a single day → '1 Nov 2026'
export function formatRange(from, to) {
  const [y, m, d1] = parts(from);
  const d2 = parts(to)[2];
  return d1 === d2 ? `${d1} ${MONTHS[m - 1]} ${y}` : `${d1}–${d2} ${MONTHS[m - 1]} ${y}`;
}

// '2026-10-01' → 'October 2026'
export function formatMonth(date) {
  const [y, m] = parts(date);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

// The ?date= in the URL if it's a real date, otherwise today.
export function dateFromParams(searchParams) {
  const d = searchParams.get('date');
  return isValidDate(d) ? d : today();
}
