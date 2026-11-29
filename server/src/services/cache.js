// Redis cache for report results (GET /reports and /reports/chart, and the doctor's copies of them).
//
// Clearing: every user has a version number in Redis. It is part of each cache key, and any
// change to the user's readings bumps it, so all their old entries stop being used at once.
// Bumping the version also covers a report computed while a reading was being saved: that result
// is stored under the old version, which is never read again. Old entries expire after CACHE_TTL.
//
// Redis is optional. Without REDIS_URL, or while Redis is down, everything is computed from
// Postgres as before. A cache problem never fails a request.
const Redis = require('ioredis');
const config = require('../config');

const PREFIX = 'sweety:';
const CACHE_TTL_SECONDS = 60 * 60; // only cleans up old versions; freshness comes from the version

let client = null;
let down = false; // true from a connection error until Redis is ready again

function getClient() {
  if (!config.redisUrl) return null;
  if (!client) {
    client = new Redis(config.redisUrl, {
      // Commands sent while first connecting wait for the connection (so a cache clear right after
      // start-up isn't lost), but never longer than this.
      commandTimeout: 300,
      maxRetriesPerRequest: 1,
      // Keep trying to reconnect in the background, at most every 5 seconds.
      retryStrategy: (times) => Math.min(times * 200, 5000),
    });
    client.on('error', (err) => {
      if (!down && !config.isTest) console.warn(`Redis unavailable, cache off: ${err.message}`);
      down = true;
    });
    client.on('ready', () => {
      if (down && !config.isTest) console.warn('Redis is back, cache on');
      down = false;
    });
  }
  return client;
}

// The client, or null when there's no Redis or it's known to be down (skip it without waiting).
function usableClient() {
  const redis = getClient();
  return redis && !down ? redis : null;
}

// Resolves once Redis is connected (tests use this before flushing).
function cacheReady() {
  const redis = getClient();
  if (!redis || redis.status === 'ready') return Promise.resolve();
  return new Promise((resolve, reject) => {
    redis.once('ready', resolve);
    redis.once('error', reject);
  });
}

const versionKey = (userId) => `${PREFIX}ver:${userId}`;

// The cached value for (userId, name), or compute() it, store it and return it.
async function cached(userId, name, compute) {
  const redis = usableClient();
  if (!redis) return compute();

  let key;
  try {
    const version = (await redis.get(versionKey(userId))) || '0';
    key = `${PREFIX}cache:${userId}:v${version}:${name}`;
    const hit = await redis.get(key);
    if (hit !== null) return JSON.parse(hit);
  } catch {
    return compute(); // Redis is down: serve straight from Postgres
  }

  const value = await compute();
  try {
    await redis.set(key, JSON.stringify(value), 'EX', CACHE_TTL_SECONDS);
  } catch {
    // Not cached this time; the next request tries again.
  }
  return value;
}

// Call after any change to a user's readings (after the change is committed).
async function invalidateUser(userId) {
  const redis = usableClient();
  if (!redis) return;
  try {
    await redis.incr(versionKey(userId));
  } catch {
    // Redis is down, so nothing is being served from it either. Entries written before the
    // outage could come back when it returns; CACHE_TTL bounds how long.
  }
}

// For tests and shutdown.
async function closeCache() {
  if (client) {
    const c = client;
    client = null;
    await c.quit().catch(() => c.disconnect());
  }
}

module.exports = {
  cached,
  invalidateUser,
  cacheReady,
  closeCache,
  getClient,
  PREFIX,
  CACHE_TTL_SECONDS,
};
