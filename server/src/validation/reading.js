const { SLOT_KEYS, SLOTS, GLUCOSE_MIN, GLUCOSE_MAX } = require('../constants');
const { isValidDate } = require('../utils/dates');

const MESSAGES = {
  // Exact wording from the brief:
  valueMissing: 'Please enter a glucose value.',
  valueRange: `Value must be between ${GLUCOSE_MIN} and ${GLUCOSE_MAX} mg/dl.`,
  dateFuture: 'Date cannot be in the future.',
  // Our own wording:
  dateMissing: 'Date is required.',
  dateInvalid: 'Date must be a valid date (YYYY-MM-DD).',
  slotMissing: 'Slot is required.',
  slotInvalid: `Slot must be one of: ${SLOTS.map((s) => s.label).join(', ')}.`,
};

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// Accepts a JSON integer (120) or a string of digits ("120"); returns the number, or null.
function parseInteger(v) {
  if (typeof v === 'number') return Number.isInteger(v) ? v : null;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim());
  return null;
}

// Pure: no database, no clock. `today` is 'YYYY-MM-DD' in the app's timezone.
// Returns { error: { field, message } } or { reading: { date, slot, value } }.
// Fields are checked in form order (date, slot, value) and the first problem is reported.
function validateReading(input, today) {
  const body = input ?? {};
  const fail = (field, message) => ({ error: { field, message } });

  if (isBlank(body.date)) return fail('date', MESSAGES.dateMissing);
  if (!isValidDate(body.date)) return fail('date', MESSAGES.dateInvalid);
  if (body.date > today) return fail('date', MESSAGES.dateFuture);

  if (isBlank(body.slot)) return fail('slot', MESSAGES.slotMissing);
  if (!SLOT_KEYS.includes(body.slot)) return fail('slot', MESSAGES.slotInvalid);

  if (isBlank(body.value)) return fail('value', MESSAGES.valueMissing);
  const value = parseInteger(body.value);
  if (value === null || value < GLUCOSE_MIN || value > GLUCOSE_MAX) {
    return fail('value', MESSAGES.valueRange);
  }

  return { reading: { date: body.date, slot: body.slot, value } };
}

module.exports = { validateReading, MESSAGES };
