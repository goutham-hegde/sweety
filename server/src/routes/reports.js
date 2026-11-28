const express = require('express');
const config = require('../config');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { todayIn } = require('../utils/dates');
const { reportDateParam, monthParam } = require('./params');
const { getReport, getChart } = require('../services/reports');

const router = express.Router();
router.use(requireAuth, requireRole('patient'));

// GET /api/reports?date=YYYY-MM-DD   (date defaults to today in APP_TIMEZONE)
router.get('/', async (req, res) => {
  const date = reportDateParam(req.query, todayIn(config.appTimezone));
  res.json(await getReport(req.user.id, date));
});

// GET /api/reports/chart?month=YYYY-MM   (month defaults to the current one)
router.get('/chart', async (req, res) => {
  const month = monthParam(req.query, todayIn(config.appTimezone));
  res.json(await getChart(req.user.id, month));
});

module.exports = router;
