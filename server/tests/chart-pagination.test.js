const request = require('supertest');
const app = require('../src/app');
const config = require('../src/config');
const { todayIn } = require('../src/utils/dates');
const { patientAgent, seedReadings } = require('./helpers');

let asha;
beforeEach(async () => {
  asha = await patientAgent('asha@example.com');
});

describe('GET /api/reports/chart', () => {
  it('needs a login', async () => {
    expect((await request(app).get('/api/reports/chart')).status).toBe(401);
  });

  it('lists every day of the month, with nulls on empty days', async () => {
    await seedReadings(asha.id, [
      ['2026-02-01', 'morning_fasting', 100],
      ['2026-02-01', 'after_lunch', 151],
      ['2026-02-28', 'after_dinner', 300],
      ['2026-03-01', 'after_dinner', 400], // next month: not included
    ]);
    const res = await asha.agent.get('/api/reports/chart?month=2026-02');
    expect(res.status).toBe(200);
    expect(res.body.month).toBe('2026-02');
    expect(res.body.days).toHaveLength(28);
    expect(res.body.days[0]).toEqual({
      date: '2026-02-01',
      count: 2,
      min: 100,
      max: 151,
      avg: 125.5,
    });
    expect(res.body.days[1]).toEqual({
      date: '2026-02-02',
      count: 0,
      min: null,
      max: null,
      avg: null,
    });
    expect(res.body.days[27]).toMatchObject({ date: '2026-02-28', count: 1, avg: 300 });
  });

  it('has 29 days for February in a leap year and 31 for December', async () => {
    expect((await asha.agent.get('/api/reports/chart?month=2028-02')).body.days).toHaveLength(29);
    const dec = (await asha.agent.get('/api/reports/chart?month=2026-12')).body.days;
    expect(dec).toHaveLength(31);
    expect(dec.at(-1).date).toBe('2026-12-31');
  });

  it('defaults to the current month', async () => {
    const res = await asha.agent.get('/api/reports/chart');
    expect(res.body.month).toBe(todayIn(config.appTimezone).slice(0, 7));
  });

  it("only counts the user's own readings", async () => {
    const ravi = await patientAgent('ravi@example.com');
    await seedReadings(ravi.id, [['2026-02-01', 'after_lunch', 300]]);
    const res = await asha.agent.get('/api/reports/chart?month=2026-02');
    expect(res.body.days[0].count).toBe(0);
  });

  it.each(['2026-13', '2026-00', '2026-1', 'november', '2026-11-01', '0000-01'])(
    'rejects month=%s',
    async (month) => {
      const res = await asha.agent.get(`/api/reports/chart?month=${month}`);
      expect(res.status).toBe(400);
      expect(res.body.error).toEqual({
        message: 'Month must be a valid month (YYYY-MM).',
        field: 'month',
      });
    },
  );
});

describe('GET /api/readings pagination and order', () => {
  // 3 days × 2 slots = 6 readings
  beforeEach(() =>
    seedReadings(asha.id, [
      ['2026-10-01', 'morning_fasting', 101],
      ['2026-10-01', 'after_dinner', 102],
      ['2026-10-02', 'morning_fasting', 103],
      ['2026-10-02', 'after_dinner', 104],
      ['2026-10-03', 'morning_fasting', 105],
      ['2026-10-03', 'after_dinner', 106],
    ]),
  );

  const values = (res) => res.body.readings.map((r) => r.value);

  it('returns no pagination block without page or limit (unchanged behaviour)', async () => {
    const res = await asha.agent.get('/api/readings');
    expect(Object.keys(res.body)).toEqual(['readings']);
    expect(values(res)).toEqual([101, 102, 103, 104, 105, 106]);
  });

  it('pages through the readings', async () => {
    const p1 = await asha.agent.get('/api/readings?page=1&limit=4');
    expect(values(p1)).toEqual([101, 102, 103, 104]);
    expect(p1.body.pagination).toEqual({ page: 1, limit: 4, total: 6, totalPages: 2 });

    const p2 = await asha.agent.get('/api/readings?page=2&limit=4');
    expect(values(p2)).toEqual([105, 106]);
  });

  it('returns an empty page past the end', async () => {
    const res = await asha.agent.get('/api/readings?page=5&limit=4');
    expect(res.status).toBe(200);
    expect(res.body.readings).toEqual([]);
    expect(res.body.pagination.total).toBe(6);
  });

  it('defaults to page 1 and limit 20', async () => {
    expect((await asha.agent.get('/api/readings?page=1')).body.pagination).toMatchObject({
      page: 1,
      limit: 20,
    });
    expect((await asha.agent.get('/api/readings?limit=2')).body.pagination).toMatchObject({
      page: 1,
      limit: 2,
    });
  });

  it('orders newest first with order=desc, slots reversed within a day too', async () => {
    const res = await asha.agent.get('/api/readings?order=desc&page=1&limit=3');
    expect(values(res)).toEqual([106, 105, 104]);
  });

  it('combines with a date range', async () => {
    const res = await asha.agent.get('/api/readings?from=2026-10-02&page=1&limit=10');
    expect(values(res)).toEqual([103, 104, 105, 106]);
    expect(res.body.pagination.total).toBe(4);
  });

  it('counts only the user’s own readings', async () => {
    const ravi = await patientAgent('ravi@example.com');
    const res = await ravi.agent.get('/api/readings?page=1');
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0 });
  });

  it.each([
    ['page', '0', 'Page must be a whole number of at least 1.'],
    ['page', '-1', 'Page must be a whole number of at least 1.'],
    ['page', '1.5', 'Page must be a whole number of at least 1.'],
    ['page', 'abc', 'Page must be a whole number of at least 1.'],
    ['page', '99999999999', 'Page must be a whole number of at least 1.'],
    ['limit', '0', 'Limit must be a whole number from 1 to 100.'],
    ['limit', '101', 'Limit must be a whole number from 1 to 100.'],
    ['limit', 'ten', 'Limit must be a whole number from 1 to 100.'],
    ['order', 'newest', 'Order must be asc or desc.'],
  ])('rejects %s=%s', async (name, value, message) => {
    const res = await asha.agent.get(`/api/readings?${name}=${value}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message, field: name });
  });

  it('accepts limit=100', async () => {
    expect((await asha.agent.get('/api/readings?limit=100')).status).toBe(200);
  });
});
