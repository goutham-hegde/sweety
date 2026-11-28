// Patient side of the doctor role: see the doctors, pick one, remove them.
const express = require('express');
const HttpError = require('../utils/httpError');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const doctors = require('../services/doctors');

const MAX_INT = 2147483647;

const router = express.Router();
// Middleware per route, not router.use(): this router is mounted at /api, and a router.use()
// here would also run for every other /api request that passes through it.
const patientOnly = [requireAuth, requireRole('patient')];

// GET /api/doctors → { doctors: [{ id, name }] }
router.get('/doctors', patientOnly, async (req, res) => {
  res.json({ doctors: await doctors.listDoctors() });
});

// GET /api/my-doctor → { doctor: { id, name } | null }
router.get('/my-doctor', patientOnly, async (req, res) => {
  res.json({ doctor: await doctors.getMyDoctor(req.user.id) });
});

// PUT /api/my-doctor { doctorId } → { doctor }   (replaces the current doctor)
router.put('/my-doctor', patientOnly, async (req, res) => {
  const doctorId = req.body?.doctorId;
  if (!Number.isInteger(doctorId) || doctorId < 1 || doctorId > MAX_INT) {
    throw new HttpError(400, 'Choose a doctor.', 'doctorId');
  }
  res.json({ doctor: await doctors.setMyDoctor(req.user.id, doctorId) });
});

// DELETE /api/my-doctor → 204
router.delete('/my-doctor', patientOnly, async (req, res) => {
  await doctors.removeMyDoctor(req.user.id);
  res.status(204).end();
});

module.exports = router;
