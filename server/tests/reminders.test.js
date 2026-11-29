// The daily reminder log and its BullMQ worker.
const { Queue, QueueEvents } = require('bullmq');
const config = require('../src/config');
const {
  patientsMissingReadings,
  reminderLine,
  runReminders,
} = require('../src/services/reminders');
const { processReminderJob, createReminderWorker } = require('../src/worker');
const { patientAgent, doctorAgent, seedReadings } = require('./helpers');

const DATE = '2026-11-29'; // a Sunday
const ALL_SLOTS = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'];

describe('reminder lines', () => {
  it('uses the chosen wording', () => {
    expect(reminderLine({ name: 'Sweety', count: 2 }, DATE)).toBe(
      'Reminder for Sweety: 2 readings missing on Sun, 29 Nov 2026.',
    );
  });

  it('says "reading" for one and counts a day with none', () => {
    expect(reminderLine({ name: 'Asha', count: 3 }, DATE)).toBe(
      'Reminder for Asha: 1 reading missing on Sun, 29 Nov 2026.',
    );
    expect(reminderLine({ name: 'Asha', count: 0 }, DATE)).toBe(
      'Reminder for Asha: 4 readings missing on Sun, 29 Nov 2026.',
    );
  });
});

describe('patients to remind', () => {
  it('lists patients with fewer than 4 readings that day, and no doctors', async () => {
    const full = await patientAgent('full@example.com', 'Full');
    const some = await patientAgent('some@example.com', 'Some');
    const none = await patientAgent('none@example.com', 'None');
    await doctorAgent('dr@example.com');
    await seedReadings(
      full.id,
      ALL_SLOTS.map((slot) => [DATE, slot, 110]),
    );
    await seedReadings(some.id, [
      [DATE, 'morning_fasting', 100],
      [DATE, 'after_lunch', 150],
    ]);
    // Readings on other days don't count.
    await seedReadings(none.id, [['2026-11-28', 'morning_fasting', 100]]);

    expect(await patientsMissingReadings(DATE)).toEqual([
      { id: some.id, name: 'Some', count: 2 },
      { id: none.id, name: 'None', count: 0 },
    ]);
  });

  it('logs one line per patient and returns them', async () => {
    await patientAgent('asha@example.com', 'Asha');
    const logged = [];
    const lines = await runReminders(DATE, (line) => logged.push(line));
    expect(lines).toEqual(['Reminder for Asha: 4 readings missing on Sun, 29 Nov 2026.']);
    expect(logged).toEqual(lines);
  });
});

describe('BullMQ worker', () => {
  if (!config.redisUrl) {
    throw new Error('These tests need Redis: set TEST_REDIS_URL (see server/.env.example)');
  }

  it('checks today when the job has no date', async () => {
    await patientAgent('asha@example.com', 'Asha');
    const logged = [];
    const result = await processReminderJob({ data: {} }, (line) => logged.push(line));
    expect(result).toEqual({ date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), reminded: 1 });
    expect(logged[1]).toBe(`[reminders] ${result.date}: 1 patient reminded`);
  });

  it('runs a queued reminder job', async () => {
    await patientAgent('asha@example.com', 'Asha');
    const connection = { url: config.redisUrl };
    const queueName = `reminders-test-${Date.now()}`;
    const queue = new Queue(queueName, { connection });
    const events = new QueueEvents(queueName, { connection });
    const logged = [];
    const worker = createReminderWorker({ connection, queueName, log: (l) => logged.push(l) });
    try {
      await events.waitUntilReady();
      const job = await queue.add('reminder-now', { date: DATE });
      const result = await job.waitUntilFinished(events, 10000);
      expect(result).toEqual({ date: DATE, reminded: 1 });
      expect(logged).toEqual([
        'Reminder for Asha: 4 readings missing on Sun, 29 Nov 2026.',
        `[reminders] ${DATE}: 1 patient reminded`,
      ]);
    } finally {
      await worker.close();
      await events.close();
      await queue.obliterate({ force: true });
      await queue.close();
    }
  }, 20000);
});
