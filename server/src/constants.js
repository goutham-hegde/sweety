// The four daily reading slots, in the order they happen in a day.
// `key` is what the API and database use; `label` is what users see.
const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((s) => s.key);
const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));

const MAX_READINGS_PER_DAY = 4;
const GLUCOSE_MIN = 40;
const GLUCOSE_MAX = 600;

module.exports = {
  SLOTS,
  SLOT_KEYS,
  SLOT_LABELS,
  MAX_READINGS_PER_DAY,
  GLUCOSE_MIN,
  GLUCOSE_MAX,
};
