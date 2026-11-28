const pool = require('../db/pool');
const HttpError = require('../utils/httpError');

const DOCTOR_NOT_FOUND = 'Doctor not found.';
const PATIENT_NOT_FOUND = 'Patient not found.';

// ---------- patient side ----------

async function listDoctors() {
  const { rows } = await pool.query(
    "SELECT id, name FROM users WHERE role = 'doctor' ORDER BY name, id",
  );
  return rows;
}

async function getMyDoctor(patientId) {
  const { rows } = await pool.query(
    `SELECT d.id, d.name
       FROM users p
       JOIN users d ON d.id = p.doctor_id
      WHERE p.id = $1`,
    [patientId],
  );
  return rows[0] ?? null;
}

// One doctor at a time: choosing a doctor replaces the current one.
async function setMyDoctor(patientId, doctorId) {
  // The doctor must exist and actually be a doctor. Done in one statement, so a doctor
  // deleted in the meantime can't slip in.
  const { rows } = await pool.query(
    `UPDATE users p
        SET doctor_id = d.id
       FROM users d
      WHERE p.id = $1 AND d.id = $2 AND d.role = 'doctor'
      RETURNING d.id, d.name`,
    [patientId, doctorId],
  );
  if (rows.length === 0) throw new HttpError(404, DOCTOR_NOT_FOUND);
  return rows[0];
}

async function removeMyDoctor(patientId) {
  await pool.query('UPDATE users SET doctor_id = NULL WHERE id = $1', [patientId]);
}

// ---------- doctor side ----------

async function listPatients(doctorId) {
  const { rows } = await pool.query(
    "SELECT id, name, email FROM users WHERE doctor_id = $1 AND role = 'patient' ORDER BY name, id",
    [doctorId],
  );
  return rows;
}

// Throws 404 unless the patient picked this doctor. A patient of another doctor looks exactly
// like one that doesn't exist, so a doctor can't find out who else is registered.
async function assertPatientOf(doctorId, patientId) {
  const { rowCount } = await pool.query(
    "SELECT 1 FROM users WHERE id = $1 AND doctor_id = $2 AND role = 'patient'",
    [patientId, doctorId],
  );
  if (rowCount === 0) throw new HttpError(404, PATIENT_NOT_FOUND);
}

module.exports = {
  listDoctors,
  getMyDoctor,
  setMyDoctor,
  removeMyDoctor,
  listPatients,
  assertPatientOf,
  DOCTOR_NOT_FOUND,
  PATIENT_NOT_FOUND,
};
