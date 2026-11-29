const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/config');
const { todayIn, addDays } = require('../src/utils/dates');

const today = todayIn(config.appTimezone);
const yesterday = addDays(today, -1);

async function userAgent(email = 'asha@example.com') {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'correct-horse' });
  expect(res.status).toBe(201);
  return agent;
}

async function add(agent, body) {
  return agent
    .post('/api/readings')
    .send({ date: yesterday, slot: 'after_lunch', value: 120, ...body });
}

async function addOk(agent, body) {
  const res = await add(agent, body);
  expect(res.status).toBe(201);
  return res.body.reading;
}

const ALL_SLOTS = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'];

let asha;
beforeEach(async () => {
  asha = await userAgent();
});

describe('auth', () => {
  it.each([
    ['get', '/api/readings'],
    ['post', '/api/readings'],
    ['put', '/api/readings/1'],
    ['delete', '/api/readings/1'],
  ])('%s %s needs a login', async (method, path) => {
    const res = await request(app)[method](path).send({});
    expect(res.status).toBe(401);
  });
});

describe('POST /api/readings', () => {
  it('adds a reading and returns it', async () => {
    const res = await add(asha, { slot: 'after_lunch', value: 140 });
    expect(res.status).toBe(201);
    expect(res.body.reading).toEqual({
      id: expect.any(Number),
      date: yesterday,
      slot: 'after_lunch',
      value: 140,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('accepts today', async () => {
    expect((await add(asha, { date: today })).status).toBe(201);
  });

  it('rejects tomorrow', async () => {
    const res = await add(asha, { date: addDays(today, 1) });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message: 'Date cannot be in the future.', field: 'date' });
  });

  it.each([
    [39, 400],
    [40, 201],
    [600, 201],
    [601, 400],
    [120.5, 400],
    ['abc', 400],
  ])('value %p → %i', async (value, status) => {
    const res = await add(asha, { value });
    expect(res.status).toBe(status);
    if (status === 400) {
      expect(res.body.error).toEqual({
        message: 'Value must be between 40 and 600 mg/dl.',
        field: 'value',
      });
    }
  });

  it('rejects an empty value', async () => {
    const res = await add(asha, { value: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message: 'Please enter a glucose value.', field: 'value' });
  });

  it('rejects a second reading in the same slot on the same day', async () => {
    await addOk(asha, { slot: 'after_lunch' });
    const res = await add(asha, { slot: 'after_lunch', value: 150 });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      message: 'You already have an After lunch reading for this date.',
      field: 'slot',
    });
  });

  it('uses "a" before a label starting with a consonant', async () => {
    await addOk(asha, { slot: 'morning_fasting' });
    const res = await add(asha, { slot: 'morning_fasting' });
    expect(res.body.error.message).toBe(
      'You already have a Morning (fasting) reading for this date.',
    );
  });

  it('allows the same slot on a different day', async () => {
    await addOk(asha, { date: yesterday });
    expect((await add(asha, { date: addDays(yesterday, -1) })).status).toBe(201);
  });

  it('allows the same slot and day for a different user', async () => {
    await addOk(asha);
    const ravi = await userAgent('ravi@example.com');
    expect((await add(ravi)).status).toBe(201);
  });

  it('rejects a 5th reading on a full day with the 4-per-day message', async () => {
    for (const slot of ALL_SLOTS) await addOk(asha, { slot });
    const res = await add(asha, { slot: 'after_dinner' });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      message: 'You can add only 4 readings per day.',
      field: 'date',
    });
  });

  it('still returns the slot message when two identical requests race', async () => {
    const results = await Promise.all([add(asha), add(asha), add(asha)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM readings');
    expect(rows[0].n).toBe(1);
  });
});

describe('GET /api/readings', () => {
  it('lists one day in slot order, not alphabetical order', async () => {
    for (const slot of ['after_dinner', 'morning_fasting', 'after_lunch', 'after_breakfast']) {
      await addOk(asha, { slot });
    }
    await addOk(asha, { date: addDays(yesterday, -1) });

    const res = await asha.get(`/api/readings?date=${yesterday}`);
    expect(res.status).toBe(200);
    expect(res.body.readings.map((r) => r.slot)).toEqual(ALL_SLOTS);
  });

  it('lists a from/to range, oldest first', async () => {
    const d1 = addDays(yesterday, -2);
    const d2 = addDays(yesterday, -1);
    await addOk(asha, { date: yesterday });
    await addOk(asha, { date: d1 });
    await addOk(asha, { date: d2 });
    await addOk(asha, { date: addDays(yesterday, -10) });

    const res = await asha.get(`/api/readings?from=${d1}&to=${yesterday}`);
    expect(res.body.readings.map((r) => r.date)).toEqual([d1, d2, yesterday]);
  });

  it('lists everything without filters', async () => {
    await addOk(asha, { date: yesterday });
    await addOk(asha, { date: addDays(yesterday, -30) });
    const res = await asha.get('/api/readings');
    expect(res.body.readings).toHaveLength(2);
  });

  it('returns an empty list for a day with no readings', async () => {
    const res = await asha.get(`/api/readings?date=${yesterday}`);
    expect(res.body).toEqual({ readings: [] });
  });

  it('never includes other users’ readings', async () => {
    await addOk(asha);
    const ravi = await userAgent('ravi@example.com');
    const res = await ravi.get('/api/readings');
    expect(res.body.readings).toEqual([]);
  });

  it.each(['date', 'from', 'to'])('rejects an invalid %s parameter', async (name) => {
    const res = await asha.get(`/api/readings?${name}=2026-02-30`);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      message: 'Date must be a valid date (YYYY-MM-DD).',
      field: name,
    });
  });
});

describe('PUT /api/readings/:id', () => {
  const put = (agent, id, body) =>
    agent
      .put(`/api/readings/${id}`)
      .send({ date: yesterday, slot: 'after_lunch', value: 120, ...body });

  it('edits a reading in place (same slot and day) and bumps updatedAt', async () => {
    const before = await addOk(asha, { value: 120 });
    const res = await put(asha, before.id, { value: 180 });
    expect(res.status).toBe(200);
    expect(res.body.reading).toMatchObject({ id: before.id, value: 180, slot: 'after_lunch' });
    expect(res.body.reading.createdAt).toBe(before.createdAt);
    expect(new Date(res.body.reading.updatedAt) > new Date(before.updatedAt)).toBe(true);
  });

  it('edits a reading on a full day without hitting the 4-per-day rule', async () => {
    const readings = [];
    for (const slot of ALL_SLOTS) readings.push(await addOk(asha, { slot }));
    const res = await put(asha, readings[0].id, { slot: 'morning_fasting', value: 99 });
    expect(res.status).toBe(200);
  });

  it('can move a reading to a free slot', async () => {
    const r = await addOk(asha, { slot: 'after_lunch' });
    const res = await put(asha, r.id, { slot: 'after_dinner' });
    expect(res.status).toBe(200);
    expect(res.body.reading.slot).toBe('after_dinner');
  });

  it('rejects moving a reading into a taken slot', async () => {
    await addOk(asha, { slot: 'after_dinner' });
    const r = await addOk(asha, { slot: 'after_lunch' });
    const res = await put(asha, r.id, { slot: 'after_dinner' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You already have an After dinner reading for this date.');
  });

  it('rejects moving a reading onto a full day', async () => {
    for (const slot of ALL_SLOTS) await addOk(asha, { slot });
    const r = await addOk(asha, { date: addDays(yesterday, -1) });
    const res = await put(asha, r.id, { date: yesterday });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You can add only 4 readings per day.');
  });

  it('validates the body like POST', async () => {
    const r = await addOk(asha);
    const res = await put(asha, r.id, { value: 601 });
    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('value');
  });

  it.each(['999999', 'abc', '0', '-1', '1.5', '99999999999'])(
    'returns 404 for id %s',
    async (id) => {
      const res = await put(asha, id, {});
      expect(res.status).toBe(404);
      expect(res.body.error).toEqual({ message: 'Reading not found.' });
    },
  );
});

describe('DELETE /api/readings/:id', () => {
  it('deletes the reading', async () => {
    const r = await addOk(asha);
    expect((await asha.delete(`/api/readings/${r.id}`)).status).toBe(204);
    expect((await asha.get('/api/readings')).body.readings).toEqual([]);
  });

  it('frees the slot for a new reading', async () => {
    const r = await addOk(asha);
    await asha.delete(`/api/readings/${r.id}`);
    expect((await add(asha)).status).toBe(201);
  });

  it('returns 404 the second time', async () => {
    const r = await addOk(asha);
    await asha.delete(`/api/readings/${r.id}`);
    expect((await asha.delete(`/api/readings/${r.id}`)).status).toBe(404);
  });
});

describe("another user's reading", () => {
  let ravi;
  let ashaReading;
  beforeEach(async () => {
    ashaReading = await addOk(asha, { value: 111 });
    ravi = await userAgent('ravi@example.com');
  });

  it('cannot be edited (404, and unchanged)', async () => {
    const res = await ravi
      .put(`/api/readings/${ashaReading.id}`)
      .send({ date: yesterday, slot: 'after_lunch', value: 300 });
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ message: 'Reading not found.' });
    const { rows } = await pool.query('SELECT value FROM readings WHERE id = $1', [ashaReading.id]);
    expect(rows[0].value).toBe(111);
  });

  it('cannot be deleted (404, and still there)', async () => {
    const res = await ravi.delete(`/api/readings/${ashaReading.id}`);
    expect(res.status).toBe(404);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM readings');
    expect(rows[0].n).toBe(1);
  });

  it('is not listed', async () => {
    const res = await ravi.get(`/api/readings?date=${yesterday}`);
    expect(res.body.readings).toEqual([]);
  });
});
