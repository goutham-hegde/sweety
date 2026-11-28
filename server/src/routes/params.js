// Parsing of URL params and query strings shared by the readings, reports and doctor routes.
const HttpError = require('../utils/httpError');
const { isValidDate } = require('../utils/dates');
const { MESSAGES } = require('../validation/reading');

const MAX_INT = 2147483647; // largest Postgres INTEGER
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

const PARAM_MESSAGES = {
  month: 'Month must be a valid month (YYYY-MM).',
  page: 'Page must be a whole number of at least 1.',
  limit: `Limit must be a whole number from 1 to ${MAX_LIMIT}.`,
  order: 'Order must be asc or desc.',
};

// '12' → 12. Anything that can't be an id → the given 404, just like an id that doesn't exist.
function parseId(raw, notFoundMessage) {
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!(id >= 1 && id <= MAX_INT)) throw new HttpError(404, notFoundMessage);
  return id;
}

function dateParam(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (!isValidDate(value)) throw new HttpError(400, MESSAGES.dateInvalid, name);
  return value;
}

// A whole number in [min, max], or `fallback` when absent.
function intParam(query, name, min, max, fallback) {
  const raw = query[name];
  if (raw === undefined) return fallback;
  const n = typeof raw === 'string' && /^\d{1,9}$/.test(raw) ? Number(raw) : NaN;
  if (!(n >= min && n <= max)) throw new HttpError(400, PARAM_MESSAGES[name], name);
  return n;
}

// The options GET /readings accepts:
//   ?date=YYYY-MM-DD | ?from=&to= (either end optional) | nothing (all)
//   &order=asc|desc        (default asc: oldest first)
//   &page=N&limit=N        (pagination, only when either is given)
function readingsQuery(query) {
  const date = dateParam(query, 'date');
  const range = date
    ? { from: date, to: date }
    : { from: dateParam(query, 'from'), to: dateParam(query, 'to') };

  const order = query.order ?? 'asc';
  if (order !== 'asc' && order !== 'desc') {
    throw new HttpError(400, PARAM_MESSAGES.order, 'order');
  }

  const paginate = query.page !== undefined || query.limit !== undefined;
  const page = intParam(query, 'page', 1, 1e9, 1);
  const limit = intParam(query, 'limit', 1, MAX_LIMIT, DEFAULT_LIMIT);

  return { ...range, order, ...(paginate ? { page, limit } : {}) };
}

// ?date= for reports, defaulting to `today`.
function reportDateParam(query, today) {
  const date = query.date ?? today;
  // January of year 1 has no previous month (Postgres has no year 0), so it can't be reported on.
  if (!isValidDate(date) || date < '0001-02-01') {
    throw new HttpError(400, MESSAGES.dateInvalid, 'date');
  }
  return date;
}

// '2026-11' → '2026-11'; missing → the month of `today`.
function monthParam(query, today) {
  const value = query.month ?? today.slice(0, 7);
  const m = typeof value === 'string' && /^(\d{4})-(\d{2})$/.exec(value);
  if (!m || Number(m[1]) < 1 || Number(m[2]) < 1 || Number(m[2]) > 12) {
    throw new HttpError(400, PARAM_MESSAGES.month, 'month');
  }
  return value;
}

module.exports = {
  parseId,
  dateParam,
  readingsQuery,
  reportDateParam,
  monthParam,
  PARAM_MESSAGES,
};
