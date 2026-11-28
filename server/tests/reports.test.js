const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/config');
const { todayIn } = require('../src/utils/dates');

const DATE = '2026-10-15';

let agent;
let userId;

async function register(email) {
  const a = request.agent(app);
  const res = await a
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'correct-horse' });
  expect(res.status).toBe(201);
  return { agent: a, id: res.body.user.id };
}

// Inserts straight into the table, so test data can be on any date.
async function seed(uid, rows) {
  for (const [date, slot, value] of rows) {
    await pool.query(
      'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
      [uid, date, slot, value],
    );
  }
}

const empty = (from, to) => ({ from, to, count: 0, min: null, max: null, avg: null });

beforeEach(async () => {
  ({ agent, id: userId } = await register('asha@example.com'));
});

describe('GET /api/reports', () => {
  it('needs a login', async () => {
    expect((await request(app).get(`/api/reports?date=${DATE}`)).status).toBe(401);
  });

  it('summarises the day, the month so far and the previous month', async () => {
    await seed(userId, [
      // the report day
      [DATE, 'after_dinner', 180],
      [DATE, 'morning_fasting', 95],
      [DATE, 'after_lunch', 150],
      // earlier this month
      ['2026-10-01', 'morning_fasting', 100],
      ['2026-10-14', 'after_lunch', 210],
      // later this month: not in month-to-date
      ['2026-10-16', 'after_lunch', 599],
      // previous month, both ends
      ['2026-09-01', 'morning_fasting', 80],
      ['2026-09-30', 'after_dinner', 101],
      // two months back: in nothing
      ['2026-08-31', 'after_dinner', 40],
    ]);

    const res = await agent.get(`/api/reports?date=${DATE}`);
    expect(res.status).toBe(200);
    expect(res.body.date).toBe(DATE);
    // 425 / 3 = 141.67
    expect(res.body.daily).toEqual({
      from: DATE,
      to: DATE,
      count: 3,
      min: 95,
      max: 180,
      avg: 141.7,
    });
    // 735 / 5 = 147
    expect(res.body.monthToDate).toEqual({
      from: '2026-10-01',
      to: DATE,
      count: 5,
      min: 95,
      max: 210,
      avg: 147,
    });
    expect(res.body.previousMonth).toEqual({
      from: '2026-09-01',
      to: '2026-09-30',
      count: 2,
      min: 80,
      max: 101,
      avg: 90.5,
    });
  });

  it('returns numbers, not strings', async () => {
    await seed(userId, [[DATE, 'after_lunch', 120]]);
    const { daily } = (await agent.get(`/api/reports?date=${DATE}`)).body;
    for (const key of ['count', 'min', 'max', 'avg']) expect(typeof daily[key]).toBe('number');
  });

  it('rounds the average to one decimal place', async () => {
    await seed(userId, [
      [DATE, 'morning_fasting', 100],
      [DATE, 'after_breakfast', 100],
      [DATE, 'after_lunch', 101],
    ]);
    const { daily } = (await agent.get(`/api/reports?date=${DATE}`)).body;
    expect(daily.avg).toBe(100.3);
  });

  it("lists the day's readings in slot order", async () => {
    await seed(userId, [
      [DATE, 'after_dinner', 180],
      [DATE, 'morning_fasting', 95],
      [DATE, 'after_lunch', 150],
      [DATE, 'after_breakfast', 140],
      ['2026-10-14', 'after_lunch', 210],
    ]);
    const { readings } = (await agent.get(`/api/reports?date=${DATE}`)).body;
    expect(readings.map((r) => [r.slot, r.value])).toEqual([
      ['morning_fasting', 95],
      ['after_breakfast', 140],
      ['after_lunch', 150],
      ['after_dinner', 180],
    ]);
  });

  it('returns count 0 and nulls when there are no readings at all', async () => {
    const res = await agent.get(`/api/reports?date=${DATE}`);
    expect(res.body).toEqual({
      date: DATE,
      daily: empty(DATE, DATE),
      monthToDate: empty('2026-10-01', DATE),
      previousMonth: empty('2026-09-01', '2026-09-30'),
      readings: [],
    });
  });

  it('can have an empty day but a non-empty month', async () => {
    await seed(userId, [['2026-10-02', 'after_lunch', 130]]);
    const res = await agent.get(`/api/reports?date=${DATE}`);
    expect(res.body.daily).toEqual(empty(DATE, DATE));
    expect(res.body.monthToDate.count).toBe(1);
    expect(res.body.previousMonth).toEqual(empty('2026-09-01', '2026-09-30'));
  });

  it('wraps January back to December of the previous year', async () => {
    await seed(userId, [
      ['2026-12-31', 'after_dinner', 200],
      ['2027-01-01', 'after_lunch', 100],
    ]);
    const res = await agent.get('/api/reports?date=2027-01-01');
    expect(res.body.previousMonth).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-31',
      count: 1,
      avg: 200,
    });
    expect(res.body.monthToDate).toMatchObject({ count: 1, avg: 100 });
  });

  it("never includes another user's readings", async () => {
    const ravi = await register('ravi@example.com');
    await seed(ravi.id, [
      [DATE, 'after_lunch', 300],
      ['2026-09-10', 'after_lunch', 300],
    ]);
    await seed(userId, [[DATE, 'after_lunch', 100]]);

    const res = await agent.get(`/api/reports?date=${DATE}`);
    expect(res.body.daily).toMatchObject({ count: 1, avg: 100 });
    expect(res.body.previousMonth.count).toBe(0);
    expect(res.body.readings).toHaveLength(1);
  });

  it('defaults to today in the app timezone', async () => {
    const res = await agent.get('/api/reports');
    expect(res.status).toBe(200);
    expect(res.body.date).toBe(todayIn(config.appTimezone));
  });

  it.each(['2026-02-30', 'yesterday', '15-10-2026', '0001-01-15'])(
    'rejects date=%s',
    async (date) => {
      const res = await agent.get(`/api/reports?date=${date}`);
      expect(res.status).toBe(400);
      expect(res.body.error).toEqual({
        message: 'Date must be a valid date (YYYY-MM-DD).',
        field: 'date',
      });
    },
  );
});
