const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/db/pool');
const { patientAgent, doctorAgent, seedReadings } = require('./helpers');

const NO_ACCESS = { message: "You don't have access to this." };
const PATIENT_NOT_FOUND = { message: 'Patient not found.' };

let asha; // patient
let ravi; // another patient
let drA; // doctor
let drB; // another doctor

beforeEach(async () => {
  asha = await patientAgent('asha@example.com', 'Asha');
  ravi = await patientAgent('ravi@example.com', 'Ravi');
  drA = await doctorAgent('dr.a@example.com', 'Dr. A');
  drB = await doctorAgent('dr.b@example.com', 'Dr. B');
});

const pick = (patient, doctorId) => patient.agent.put('/api/my-doctor').send({ doctorId });

describe('patient side', () => {
  it('lists the doctors by name, without emails', async () => {
    const res = await asha.agent.get('/api/doctors');
    expect(res.status).toBe(200);
    expect(res.body.doctors).toEqual([
      { id: drA.id, name: 'Dr. A' },
      { id: drB.id, name: 'Dr. B' },
    ]);
  });

  it('starts with no doctor', async () => {
    const res = await asha.agent.get('/api/my-doctor');
    expect(res.body).toEqual({ doctor: null });
  });

  it('picks a doctor', async () => {
    const res = await pick(asha, drA.id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ doctor: { id: drA.id, name: 'Dr. A' } });
    expect((await asha.agent.get('/api/my-doctor')).body.doctor.id).toBe(drA.id);
  });

  it('has one doctor at a time: picking another replaces the first', async () => {
    await pick(asha, drA.id);
    await pick(asha, drB.id);
    expect((await asha.agent.get('/api/my-doctor')).body.doctor.id).toBe(drB.id);
    expect((await drA.agent.get('/api/doctor/patients')).body.patients).toEqual([]);
  });

  it('removes the doctor', async () => {
    await pick(asha, drA.id);
    expect((await asha.agent.delete('/api/my-doctor')).status).toBe(204);
    expect((await asha.agent.get('/api/my-doctor')).body.doctor).toBeNull();
  });

  it('cannot pick a patient as their doctor', async () => {
    const res = await pick(asha, ravi.id);
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ message: 'Doctor not found.' });
  });

  it('cannot pick a doctor that does not exist', async () => {
    expect((await pick(asha, 999999)).status).toBe(404);
  });

  it.each([
    ['missing', undefined],
    ['a string', String(1)],
    ['zero', 0],
    ['a fraction', 1.5],
    ['too big', 3000000000],
  ])('rejects a doctorId that is %s', async (_label, doctorId) => {
    const res = await pick(asha, doctorId);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message: 'Choose a doctor.', field: 'doctorId' });
  });

  it('is patient-only', async () => {
    for (const [method, path] of [
      ['get', '/api/doctors'],
      ['get', '/api/my-doctor'],
      ['put', '/api/my-doctor'],
      ['delete', '/api/my-doctor'],
    ]) {
      const res = await drA.agent[method](path).send({ doctorId: drB.id });
      expect(res.status).toBe(403);
      expect(res.body.error).toEqual(NO_ACCESS);
    }
  });

  it('needs a login', async () => {
    expect((await request(app).get('/api/doctors')).status).toBe(401);
    expect((await request(app).get('/api/my-doctor')).status).toBe(401);
  });
});

describe('doctor side', () => {
  beforeEach(async () => {
    await pick(asha, drA.id);
    await seedReadings(asha.id, [
      ['2026-10-15', 'morning_fasting', 100],
      ['2026-10-15', 'after_lunch', 160],
      ['2026-10-14', 'after_dinner', 200],
      ['2026-09-20', 'after_lunch', 90],
    ]);
  });

  it('lists only the patients who picked this doctor', async () => {
    await pick(ravi, drB.id);
    const res = await drA.agent.get('/api/doctor/patients');
    expect(res.status).toBe(200);
    expect(res.body.patients).toEqual([{ id: asha.id, name: 'Asha', email: 'asha@example.com' }]);
  });

  it("reads a patient's readings, same as the patient sees them", async () => {
    const res = await drA.agent.get(`/api/doctor/patients/${asha.id}/readings?date=2026-10-15`);
    expect(res.status).toBe(200);
    const own = await asha.agent.get('/api/readings?date=2026-10-15');
    expect(res.body).toEqual(own.body);
    expect(res.body.readings.map((r) => r.value)).toEqual([100, 160]);
  });

  it("reads a patient's report", async () => {
    const res = await drA.agent.get(`/api/doctor/patients/${asha.id}/reports?date=2026-10-15`);
    expect(res.status).toBe(200);
    expect(res.body.daily).toMatchObject({ count: 2, min: 100, max: 160, avg: 130 });
    expect(res.body.monthToDate).toMatchObject({ count: 3 });
    expect(res.body.previousMonth).toMatchObject({ count: 1, avg: 90 });
  });

  it("reads a patient's chart", async () => {
    const res = await drA.agent.get(`/api/doctor/patients/${asha.id}/chart?month=2026-10`);
    expect(res.status).toBe(200);
    expect(res.body.days.find((d) => d.date === '2026-10-15')).toMatchObject({
      count: 2,
      avg: 130,
    });
  });

  it("supports pagination on a patient's readings", async () => {
    const res = await drA.agent.get(`/api/doctor/patients/${asha.id}/readings?page=1&limit=2`);
    expect(res.body.pagination).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
  });

  it.each(['readings', 'reports', 'chart'])(
    "returns 404 for another doctor's patient (%s)",
    async (what) => {
      await pick(ravi, drB.id);
      const res = await drA.agent.get(`/api/doctor/patients/${ravi.id}/${what}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toEqual(PATIENT_NOT_FOUND);
    },
  );

  it('loses access when the patient removes the doctor', async () => {
    await asha.agent.delete('/api/my-doctor');
    const res = await drA.agent.get(`/api/doctor/patients/${asha.id}/reports`);
    expect(res.status).toBe(404);
  });

  it('loses access when the patient switches doctor', async () => {
    await pick(asha, drB.id);
    expect((await drA.agent.get(`/api/doctor/patients/${asha.id}/readings`)).status).toBe(404);
    expect((await drB.agent.get(`/api/doctor/patients/${asha.id}/readings`)).status).toBe(200);
  });

  it.each(['abc', '0', '99999999999', String(999999)])('returns 404 for id %s', async (id) => {
    const res = await drA.agent.get(`/api/doctor/patients/${id}/reports`);
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual(PATIENT_NOT_FOUND);
  });

  it('cannot treat another doctor as a patient', async () => {
    const res = await drA.agent.get(`/api/doctor/patients/${drB.id}/reports`);
    expect(res.status).toBe(404);
  });

  it('validates query params like the patient routes', async () => {
    const base = `/api/doctor/patients/${asha.id}`;
    expect((await drA.agent.get(`${base}/reports?date=2026-02-30`)).status).toBe(400);
    expect((await drA.agent.get(`${base}/chart?month=2026-13`)).status).toBe(400);
    expect((await drA.agent.get(`${base}/readings?limit=0`)).status).toBe(400);
  });

  it('is doctor-only', async () => {
    const res = await asha.agent.get('/api/doctor/patients');
    expect(res.status).toBe(403);
    expect(res.body.error).toEqual(NO_ACCESS);
  });

  it('needs a login', async () => {
    expect((await request(app).get('/api/doctor/patients')).status).toBe(401);
  });
});

describe('doctors are read-only', () => {
  it.each([
    ['get', '/api/readings'],
    ['post', '/api/readings'],
    ['put', '/api/readings/1'],
    ['delete', '/api/readings/1'],
    ['get', '/api/reports'],
    ['get', '/api/reports/chart'],
  ])('%s %s → 403 for a doctor', async (method, path) => {
    const res = await drA.agent[method](path).send({
      date: '2026-10-15',
      slot: 'after_lunch',
      value: 120,
    });
    expect(res.status).toBe(403);
    expect(res.body.error).toEqual(NO_ACCESS);
  });

  it('cannot register as a doctor', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'X', email: 'x@example.com', password: 'correct-horse', role: 'doctor' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('patient');
  });
});

describe('database rules', () => {
  it('leaves patients without a doctor when the doctor is deleted', async () => {
    await pick(asha, drA.id);
    await pool.query('DELETE FROM users WHERE id = $1', [drA.id]);
    expect((await asha.agent.get('/api/my-doctor')).body.doctor).toBeNull();
  });

  it('does not allow a user to be their own doctor', async () => {
    await expect(
      pool.query('UPDATE users SET doctor_id = id WHERE id = $1', [asha.id]),
    ).rejects.toThrow(/users_doctor_not_self/);
  });
});
