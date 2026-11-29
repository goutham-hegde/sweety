// BullMQ worker for the daily reminder log.
//
//   npm run worker            runs the reminder every day at 10:00 pm (APP_TIMEZONE) for that day
//   npm run worker -- --now   the same, plus one run right away (to see it work)
//
// The schedule lives in Redis (a job scheduler), so restarting the worker doesn't add a second one.
const { Queue, Worker } = require('bullmq');
const config = require('./config');
const pool = require('./db/pool');
const { todayIn } = require('./utils/dates');
const { runReminders } = require('./services/reminders');

const QUEUE_NAME = 'reminders';
const SCHEDULER_ID = 'daily-reminders';
const DAILY_PATTERN = '0 22 * * *'; // 22:00 every day, in config.appTimezone

// The job: check "today" as it is when the job runs (in APP_TIMEZONE).
async function processReminderJob(job, log = console.log) {
  const date = job.data.date || todayIn(config.appTimezone);
  const lines = await runReminders(date, log);
  log(
    `[reminders] ${date}: ${lines.length} ${lines.length === 1 ? 'patient' : 'patients'} reminded`,
  );
  return { date, reminded: lines.length };
}

function createReminderWorker({ connection, queueName = QUEUE_NAME, log = console.log }) {
  return new Worker(queueName, (job) => processReminderJob(job, log), { connection });
}

async function scheduleDailyReminders(queue) {
  await queue.upsertJobScheduler(
    SCHEDULER_ID,
    { pattern: DAILY_PATTERN, tz: config.appTimezone },
    { name: 'daily-reminder' },
  );
}

async function main() {
  if (!config.redisUrl) throw new Error('The worker needs REDIS_URL (see server/.env.example)');
  const connection = { url: config.redisUrl };
  const queue = new Queue(QUEUE_NAME, { connection });
  await scheduleDailyReminders(queue);
  if (process.argv.includes('--now')) await queue.add('reminder-now', {});

  const worker = createReminderWorker({ connection });
  worker.on('failed', (job, err) =>
    console.error(`[reminders] job ${job?.id} failed: ${err.message}`),
  );
  console.log(`Reminder worker running: every day at 22:00 ${config.appTimezone}`);

  const shutdown = async () => {
    await worker.close();
    await queue.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { processReminderJob, createReminderWorker, scheduleDailyReminders, QUEUE_NAME };
