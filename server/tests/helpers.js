const pool = require('../src/db/pool');

// Empties every app table (keeps schema_migrations) so each test starts clean.
async function resetDb() {
  const { rows } = await pool.query(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public' AND tablename <> 'schema_migrations'`,
  );
  if (rows.length === 0) return;
  const tables = rows.map((r) => `"${r.tablename}"`).join(', ');
  await pool.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

// A logged-in supertest agent for a new patient (registered through the API).
async function patientAgent(email, name = 'Test Patient') {
  const request = require('supertest');
  const app = require('../src/app');
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name, email, password: 'correct-horse' });
  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { agent, id: res.body.user.id };
}

// Doctors can't register, so they are inserted directly (like the seed script does), then logged in.
async function doctorAgent(email, name = 'Dr. Test') {
  const request = require('supertest');
  const bcrypt = require('bcrypt');
  const app = require('../src/app');
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'doctor') RETURNING id",
    [name, email, await bcrypt.hash('correct-horse', 4)],
  );
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: 'correct-horse' });
  if (res.status !== 200) throw new Error(`doctor login failed: ${res.status}`);
  return { agent, id: rows[0].id };
}

// Inserts readings straight into the table, so test data can be on any date.
async function seedReadings(userId, rows) {
  for (const [date, slot, value] of rows) {
    await pool.query(
      'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
      [userId, date, slot, value],
    );
  }
}

module.exports = { resetDb, patientAgent, doctorAgent, seedReadings };
