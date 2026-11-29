// Creates the demo patient with readings for last month and this month up to today, plus two
// demo doctors (the only way doctors are created). The patient starts with Dr. Sweety as doctor.
// Safe to run again: it deletes the demo users (and, by cascade, their readings) first.
// The values come from a fixed-seed random generator, so every run produces the same data
// (shifted to the current dates).
//
//   npm run seed
const bcrypt = require('bcrypt');
const pool = require('../src/db/pool');
const config = require('../src/config');
const { SLOT_KEYS } = require('../src/constants');
const { todayIn, addDays, getReportRanges } = require('../src/utils/dates');

const DEMO = { name: 'Sweety', email: 'sweety@example.com', password: 'sweety*123' };
const DOCTORS = [
  { name: 'Dr. Sweety', email: 'dr.sweety@example.com', password: 'sweety*123' },
  { name: 'Dr. Rao', email: 'dr.rao@example.com', password: 'sweety*123' },
];

// Small deterministic PRNG (mulberry32), so the demo data is repeatable.
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = random(20261128);
const between = (min, max) => min + Math.floor(rand() * (max - min + 1));

// Mostly in range, with the occasional high or low so all three colours appear.
function glucose(slot) {
  const r = rand();
  if (r < 0.04) return between(55, 68); // low
  if (r < 0.1) return between(190, 260); // high
  return slot === 'morning_fasting' ? between(85, 125) : between(110, 170);
}

function readingsFor(dates, today) {
  const rows = [];
  for (const date of dates) {
    const r = rand();
    if (r < 0.08) continue; // a few empty days
    let slots = SLOT_KEYS;
    if (r < 0.3) slots = SLOT_KEYS.filter(() => rand() < 0.6); // some days with fewer than 4
    if (date === today) slots = SLOT_KEYS.slice(0, 2); // today: room left to add readings
    for (const slot of slots) rows.push({ date, slot, value: glucose(slot) });
  }
  return rows;
}

async function seed() {
  const today = todayIn(config.appTimezone);
  const { previousMonth } = getReportRanges(today);

  const dates = [];
  for (let d = previousMonth[0]; d <= today; d = addDays(d, 1)) dates.push(d);
  // Always leave one recent day empty, to show the empty state.
  const emptyDay = addDays(today, -2);
  const rows = readingsFor(
    dates.filter((d) => d !== emptyDay),
    today,
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM users WHERE email = ANY($1)', [
      [DEMO.email, ...DOCTORS.map((d) => d.email)],
    ]);

    const doctorIds = [];
    for (const doc of DOCTORS) {
      const { rows: inserted } = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'doctor') RETURNING id`,
        [doc.name, doc.email, await bcrypt.hash(doc.password, 12)],
      );
      doctorIds.push(inserted[0].id);
    }

    const {
      rows: [user],
    } = await client.query(
      `INSERT INTO users (name, email, password_hash, doctor_id)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [DEMO.name, DEMO.email, await bcrypt.hash(DEMO.password, 12), doctorIds[0]],
    );
    await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       SELECT $1, d, s, v FROM unnest($2::date[], $3::text[], $4::int[]) AS t(d, s, v)`,
      [user.id, rows.map((r) => r.date), rows.map((r) => r.slot), rows.map((r) => r.value)],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  console.log(`Seeded ${rows.length} readings from ${previousMonth[0]} to ${today}.`);
  console.log(`Patient: ${DEMO.email} / ${DEMO.password}`);
  for (const doc of DOCTORS) console.log(`Doctor:  ${doc.email} / ${doc.password}`);
}

seed()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
