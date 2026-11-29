// Redis report cache: results are reused, and any change to the user's readings clears them.
const config = require('../src/config');
const { getClient, PREFIX, CACHE_TTL_SECONDS } = require('../src/services/cache');
const { patientAgent, doctorAgent, seedReadings } = require('./helpers');

if (!config.redisUrl) {
  throw new Error('These tests need Redis: set TEST_REDIS_URL (see server/.env.example)');
}

const DATE = '2026-10-15';
const MONTH = '2026-10';

let asha;

beforeEach(async () => {
  asha = await patientAgent('asha@example.com', 'Asha');
});

const report = async (agent = asha.agent) => (await agent.get(`/api/reports?date=${DATE}`)).body;
const chart = async () => (await asha.agent.get(`/api/reports/chart?month=${MONTH}`)).body;
const dayOf = (c, date) => c.days.find((d) => d.date === date);

describe('report cache', () => {
  it('serves a repeated report from Redis', async () => {
    await seedReadings(asha.id, [[DATE, 'morning_fasting', 100]]);
    expect((await report()).daily.count).toBe(1);

    // Written behind the API's back: the cached answer doesn't see it.
    await seedReadings(asha.id, [[DATE, 'after_lunch', 140]]);
    expect((await report()).daily.count).toBe(1);

    const keys = await getClient().keys(`${PREFIX}cache:${asha.id}:*`);
    expect(keys).toEqual([`${PREFIX}cache:${asha.id}:v0:report:${DATE}`]);
    const ttl = await getClient().ttl(keys[0]);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(CACHE_TTL_SECONDS);
  });

  it('is cleared when a reading is added', async () => {
    expect((await report()).daily.count).toBe(0);
    const res = await asha.agent
      .post('/api/readings')
      .send({ date: DATE, slot: 'morning_fasting', value: 100 });
    expect(res.status).toBe(201);
    const after = await report();
    expect(after.daily).toMatchObject({ count: 1, min: 100, max: 100, avg: 100 });
    expect(after.readings).toHaveLength(1);
  });

  it('is cleared when a reading is edited', async () => {
    const { body } = await asha.agent
      .post('/api/readings')
      .send({ date: DATE, slot: 'morning_fasting', value: 100 });
    expect((await report()).daily.max).toBe(100);
    await asha.agent
      .put(`/api/readings/${body.reading.id}`)
      .send({ date: DATE, slot: 'morning_fasting', value: 150 });
    expect((await report()).daily.max).toBe(150);
  });

  it('is cleared when a reading is deleted', async () => {
    const { body } = await asha.agent
      .post('/api/readings')
      .send({ date: DATE, slot: 'morning_fasting', value: 100 });
    expect((await report()).daily.count).toBe(1);
    expect((await asha.agent.delete(`/api/readings/${body.reading.id}`)).status).toBe(204);
    expect((await report()).daily.count).toBe(0);
  });

  it('clears the chart too', async () => {
    expect(dayOf(await chart(), DATE).count).toBe(0);
    await asha.agent.post('/api/readings').send({ date: DATE, slot: 'after_lunch', value: 210 });
    expect(dayOf(await chart(), DATE)).toMatchObject({ count: 1, max: 210 });
  });

  it("doesn't clear the cache when a change is rejected", async () => {
    await report();
    const res = await asha.agent
      .post('/api/readings')
      .send({ date: DATE, slot: 'morning_fasting', value: 5 });
    expect(res.status).toBe(400);
    expect(await getClient().get(`${PREFIX}ver:${asha.id}`)).toBeNull();
  });

  it("keeps each user's cache separate", async () => {
    const ravi = await patientAgent('ravi@example.com', 'Ravi');
    await seedReadings(ravi.id, [[DATE, 'morning_fasting', 90]]);
    expect((await report(ravi.agent)).daily.count).toBe(1);
    await asha.agent.post('/api/readings').send({ date: DATE, slot: 'after_lunch', value: 140 });

    // Asha's change doesn't clear Ravi's entry: a direct insert stays hidden behind it.
    await seedReadings(ravi.id, [[DATE, 'after_lunch', 120]]);
    expect((await report(ravi.agent)).daily.count).toBe(1);
    expect((await report()).daily.count).toBe(1);
  });

  it("shows the doctor the patient's latest readings", async () => {
    const dr = await doctorAgent('dr.rao@example.com');
    await asha.agent.put('/api/my-doctor').send({ doctorId: dr.id });
    const doctorReport = async () =>
      (await dr.agent.get(`/api/doctor/patients/${asha.id}/reports?date=${DATE}`)).body;

    expect((await doctorReport()).daily.count).toBe(0);
    await asha.agent.post('/api/readings').send({ date: DATE, slot: 'after_lunch', value: 140 });
    expect((await doctorReport()).daily.count).toBe(1);
  });
});

describe('without Redis', () => {
  it('computes the result when Redis is unreachable', async () => {
    let cache;
    const saved = process.env.TEST_REDIS_URL;
    process.env.TEST_REDIS_URL = 'redis://127.0.0.1:1'; // nothing listens there
    jest.isolateModules(() => {
      cache = require('../src/services/cache');
    });
    process.env.TEST_REDIS_URL = saved;
    try {
      expect(await cache.cached(1, 'report:x', async () => 42)).toBe(42);
      await expect(cache.invalidateUser(1)).resolves.toBeUndefined();
      // Once it's known to be down, Redis is skipped straight away.
      const start = Date.now();
      expect(await cache.cached(1, 'report:y', async () => 7)).toBe(7);
      expect(Date.now() - start).toBeLessThan(100);
    } finally {
      await cache.closeCache();
    }
  });
});
