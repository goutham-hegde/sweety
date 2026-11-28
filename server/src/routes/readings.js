const express = require('express');
const config = require('../config');
const HttpError = require('../utils/httpError');
const requireAuth = require('../middleware/requireAuth');
const { todayIn, isValidDate } = require('../utils/dates');
const { validateReading, MESSAGES } = require('../validation/reading');
const readings = require('../services/readings');

const router = express.Router();
router.use(requireAuth);

const MAX_INT = 2147483647; // largest Postgres INTEGER

// '12' → 12. Anything that can't be a reading id → 404, just like an id that doesn't exist.
function parseId(raw) {
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!(id >= 1 && id <= MAX_INT)) throw new HttpError(404, readings.NOT_FOUND);
  return id;
}

function validBody(body) {
  const { error, reading } = validateReading(body, todayIn(config.appTimezone));
  if (error) throw new HttpError(400, error.message, error.field);
  return reading;
}

function dateParam(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (!isValidDate(value)) throw new HttpError(400, MESSAGES.dateInvalid, name);
  return value;
}

// GET /api/readings?date=YYYY-MM-DD       one day
// GET /api/readings?from=...&to=...       a range (either end optional)
// GET /api/readings                       everything
router.get('/', async (req, res) => {
  const date = dateParam(req.query, 'date');
  const range = date
    ? { from: date, to: date }
    : { from: dateParam(req.query, 'from'), to: dateParam(req.query, 'to') };
  res.json({ readings: await readings.listReadings(req.user.id, range) });
});

router.post('/', async (req, res) => {
  const reading = await readings.createReading(req.user.id, validBody(req.body));
  res.status(201).json({ reading });
});

router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const reading = await readings.updateReading(req.user.id, id, validBody(req.body));
  res.json({ reading });
});

router.delete('/:id', async (req, res) => {
  await readings.deleteReading(req.user.id, parseId(req.params.id));
  res.status(204).end();
});

module.exports = router;
