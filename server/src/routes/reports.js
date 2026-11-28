const express = require('express');
const config = require('../config');
const HttpError = require('../utils/httpError');
const requireAuth = require('../middleware/requireAuth');
const { todayIn, isValidDate } = require('../utils/dates');
const { MESSAGES } = require('../validation/reading');
const { getReport } = require('../services/reports');

const router = express.Router();
router.use(requireAuth);

// GET /api/reports?date=YYYY-MM-DD   (date defaults to today in APP_TIMEZONE)
router.get('/', async (req, res) => {
  const date = req.query.date ?? todayIn(config.appTimezone);
  // January of year 1 has no previous month (Postgres has no year 0), so it can't be reported on.
  if (!isValidDate(date) || date < '0001-02-01') {
    throw new HttpError(400, MESSAGES.dateInvalid, 'date');
  }
  res.json(await getReport(req.user.id, date));
});

module.exports = router;
