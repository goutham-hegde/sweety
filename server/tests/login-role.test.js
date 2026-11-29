// POST /api/auth/login with the side of the login page that was used (role).
const request = require('supertest');
const app = require('../src/app');
const { patientAgent, doctorAgent } = require('./helpers');

const login = (body) => request(app).post('/api/auth/login').send(body);
const PASSWORD = 'correct-horse'; // what the helpers use

beforeEach(async () => {
  await patientAgent('asha@example.com', 'Asha');
  await doctorAgent('dr.rao@example.com', 'Dr. Rao');
});

describe('login with a role', () => {
  it('logs a patient in on the patient side', async () => {
    const res = await login({ email: 'asha@example.com', password: PASSWORD, role: 'patient' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('patient');
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('logs a doctor in on the doctor side', async () => {
    const res = await login({ email: 'dr.rao@example.com', password: PASSWORD, role: 'doctor' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('doctor');
  });

  it('refuses a doctor on the patient side, without a cookie', async () => {
    const res = await login({ email: 'dr.rao@example.com', password: PASSWORD, role: 'patient' });
    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      message: 'This is a doctor account. Use the doctor log in.',
      field: 'role',
    });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('refuses a patient on the doctor side, without a cookie', async () => {
    const res = await login({ email: 'asha@example.com', password: PASSWORD, role: 'doctor' });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('This is a patient account. Use the patient log in.');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('gives the usual message for a wrong password, whatever the side', async () => {
    const res = await login({
      email: 'dr.rao@example.com',
      password: 'wrong-pass',
      role: 'patient',
    });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Incorrect email or password.');
  });

  it('gives the usual message for an unknown email', async () => {
    const res = await login({ email: 'nobody@example.com', password: PASSWORD, role: 'doctor' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Incorrect email or password.');
  });

  it('still logs in without a role (other API clients)', async () => {
    const res = await login({ email: 'dr.rao@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it.each(['admin', '', 1, ['doctor']])('rejects the role %p', async (role) => {
    const res = await login({ email: 'asha@example.com', password: PASSWORD, role });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message: 'Role must be patient or doctor.', field: 'role' });
  });
});
