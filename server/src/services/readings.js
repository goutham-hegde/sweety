const pool = require('../db/pool');
const HttpError = require('../utils/httpError');
const { SLOT_KEYS, SLOT_LABELS, MAX_READINGS_PER_DAY } = require('../constants');

const UNIQUE_VIOLATION = '23505';
const NOT_FOUND = 'Reading not found.';

// Columns as the API returns them (camelCase JSON).
const COLUMNS = `id, reading_date AS date, slot, value,
                 created_at AS "createdAt", updated_at AS "updatedAt"`;

function slotTakenError(slot) {
  const label = SLOT_LABELS[slot];
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return new HttpError(409, `You already have ${article} ${label} reading for this date.`, 'slot');
}

// Readings for one user, oldest first and in slot order within a day.
// `from` and `to` are optional inclusive 'YYYY-MM-DD' bounds.
async function listReadings(userId, { from, to } = {}) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS}
       FROM readings
      WHERE user_id = $1
        AND ($2::date IS NULL OR reading_date >= $2)
        AND ($3::date IS NULL OR reading_date <= $3)
      ORDER BY reading_date, array_position($4::text[], slot)`,
    [userId, from ?? null, to ?? null, SLOT_KEYS],
  );
  return rows;
}

// The "4 per day" and "one per slot" rules, checked before writing so the user gets a
// specific message. `exceptId` leaves out the reading being edited.
async function checkDayRules(userId, { date, slot }, exceptId = null) {
  const { rows } = await pool.query(
    `SELECT slot FROM readings
      WHERE user_id = $1 AND reading_date = $2 AND ($3::int IS NULL OR id <> $3)`,
    [userId, date, exceptId],
  );
  // With 4 slots and one reading per slot, a full day means every slot is taken. The count is
  // checked first so this case gets the friendlier "4 per day" message.
  if (rows.length >= MAX_READINGS_PER_DAY) {
    throw new HttpError(409, `You can add only ${MAX_READINGS_PER_DAY} readings per day.`, 'date');
  }
  if (rows.some((r) => r.slot === slot)) throw slotTakenError(slot);
}

// The UNIQUE (user_id, reading_date, slot) constraint is the real guarantee: if two requests
// race past checkDayRules, the second write fails here and gets the same message.
async function writeOrSlotTaken(slot, query, params) {
  try {
    return await pool.query(query, params);
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw slotTakenError(slot);
    throw err;
  }
}

async function createReading(userId, reading) {
  await checkDayRules(userId, reading);
  const { rows } = await writeOrSlotTaken(
    reading.slot,
    `INSERT INTO readings (user_id, reading_date, slot, value)
     VALUES ($1, $2, $3, $4)
     RETURNING ${COLUMNS}`,
    [userId, reading.date, reading.slot, reading.value],
  );
  return rows[0];
}

async function updateReading(userId, id, reading) {
  // Another user's reading looks exactly like a missing one (404, not 403),
  // so the API doesn't reveal which ids exist.
  const owned = await pool.query('SELECT 1 FROM readings WHERE id = $1 AND user_id = $2', [
    id,
    userId,
  ]);
  if (owned.rowCount === 0) throw new HttpError(404, NOT_FOUND);

  await checkDayRules(userId, reading, id);
  const { rows } = await writeOrSlotTaken(
    reading.slot,
    `UPDATE readings
        SET reading_date = $3, slot = $4, value = $5, updated_at = now()
      WHERE id = $1 AND user_id = $2
      RETURNING ${COLUMNS}`,
    [id, userId, reading.date, reading.slot, reading.value],
  );
  // Deleted between the ownership check and the update.
  if (rows.length === 0) throw new HttpError(404, NOT_FOUND);
  return rows[0];
}

async function deleteReading(userId, id) {
  const { rowCount } = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [
    id,
    userId,
  ]);
  if (rowCount === 0) throw new HttpError(404, NOT_FOUND);
}

module.exports = { listReadings, createReading, updateReading, deleteReading, NOT_FOUND };
