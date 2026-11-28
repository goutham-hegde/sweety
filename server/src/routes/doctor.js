// Doctor side: read-only access to the patients who picked this doctor.
const express = require('express');
const config = require('../config');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { todayIn } = require('../utils/dates');
const { parseId, readingsQuery, reportDateParam, monthParam } = require('./params');
const doctors = require('../services/doctors');
const { readingsResponse } = require('../services/readings');
const { getReport, getChart } = require('../services/reports');

const router = express.Router();
router.use(requireAuth, requireRole('doctor'));

// The patient in /patients/:id, after checking they are this doctor's patient (else 404).
async function myPatient(req) {
  const patientId = parseId(req.params.id, doctors.PATIENT_NOT_FOUND);
  await doctors.assertPatientOf(req.user.id, patientId);
  return patientId;
}

// GET /api/doctor/patients → { patients: [{ id, name, email }] }
router.get('/patients', async (req, res) => {
  res.json({ patients: await doctors.listPatients(req.user.id) });
});

// Same query options and response as GET /api/readings.
router.get('/patients/:id/readings', async (req, res) => {
  const patientId = await myPatient(req);
  res.json(await readingsResponse(patientId, readingsQuery(req.query)));
});

// Same as GET /api/reports.
router.get('/patients/:id/reports', async (req, res) => {
  const patientId = await myPatient(req);
  res.json(await getReport(patientId, reportDateParam(req.query, todayIn(config.appTimezone))));
});

// Same as GET /api/reports/chart.
router.get('/patients/:id/chart', async (req, res) => {
  const patientId = await myPatient(req);
  res.json(await getChart(patientId, monthParam(req.query, todayIn(config.appTimezone))));
});

module.exports = router;
