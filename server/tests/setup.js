const pool = require('../src/db/pool');
const { getClient, cacheReady, closeCache } = require('../src/services/cache');
const { resetDb } = require('./helpers');

// Each test starts with empty tables and an empty test Redis database (TEST_REDIS_URL),
// because ids restart at 1 and would otherwise hit another test's cached reports.
beforeEach(async () => {
  await resetDb();
  const redis = getClient();
  if (redis) {
    await cacheReady();
    await redis.flushdb();
  }
});

afterAll(async () => {
  await pool.end();
  await closeCache();
});
