// Mirrors server/src/constants.js. Keep the two in sync.
export const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];
export const SLOT_KEYS = SLOTS.map((s) => s.key);
export const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));

export const MAX_READINGS_PER_DAY = 4;
export const GLUCOSE_MIN = 40;
export const GLUCOSE_MAX = 600;

// Must match APP_TIMEZONE on the server: it decides what "today" is.
export const APP_TIMEZONE = 'Asia/Kolkata';

// Display-only colour bands (simple bands, the same for every slot).
export const BAND_LOW_BELOW = 70;
export const BAND_HIGH_ABOVE = 180;

export function band(value) {
  if (value < BAND_LOW_BELOW) return 'low';
  if (value > BAND_HIGH_ABOVE) return 'high';
  return 'ok';
}
