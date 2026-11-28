const express = require('express');
const config = require('../config');
const HttpError = require('../utils/httpError');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { todayIn } = require('../utils/dates');
const { validateReading } = require('../validation/reading');
const { parseId, readingsQuery } = require('./params');
const readings = require('../services/readings');

const router = express.Router();
// Only patients record readings; doctors view their patients' through /api/doctor.
router.use(requireAuth, requireRole('patient'));

const readingId = (raw) => parseId(raw, readings.NOT_FOUND);

function validBody(body) {
  const { error, reading } = validateReading(body, todayIn(config.appTimezone));
  if (error) throw new HttpError(400, error.message, error.field);
  return reading;
}

// GET /api/readings?date=YYYY-MM-DD | ?from=&to= | (nothing)  [&order=asc|desc] [&page=&limit=]
router.get('/', async (req, res) => {
  res.json(await readings.readingsResponse(req.user.id, readingsQuery(req.query)));
});

router.post('/', async (req, res) => {
  const reading = await readings.createReading(req.user.id, validBody(req.body));
  res.status(201).json({ reading });
});

router.put('/:id', async (req, res) => {
  const id = readingId(req.params.id);
  const reading = await readings.updateReading(req.user.id, id, validBody(req.body));
  res.json({ reading });
});

router.delete('/:id', async (req, res) => {
  await readings.deleteReading(req.user.id, readingId(req.params.id));
  res.status(204).end();
});

module.exports = router;
