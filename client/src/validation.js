// Client-side checks that mirror the server's rules and messages exactly, for instant feedback.
// The server still checks everything, and its errors are shown the same way.
import {
  SLOTS,
  SLOT_KEYS,
  SLOT_LABELS,
  GLUCOSE_MIN,
  GLUCOSE_MAX,
  MAX_READINGS_PER_DAY,
} from './constants';
import { isValidDate } from './utils/dates';

export const MESSAGES = {
  valueMissing: 'Please enter a glucose value.',
  valueRange: `Value must be between ${GLUCOSE_MIN} and ${GLUCOSE_MAX} mg/dl.`,
  dateFuture: 'Date cannot be in the future.',
  dateMissing: 'Date is required.',
  dateInvalid: 'Date must be a valid date (YYYY-MM-DD).',
  slotMissing: 'Slot is required.',
  slotInvalid: `Slot must be one of: ${SLOTS.map((s) => s.label).join(', ')}.`,
  dayFull: `You can add only ${MAX_READINGS_PER_DAY} readings per day.`,
};

export function slotTakenMessage(slot) {
  const label = SLOT_LABELS[slot];
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

// Returns { field, message } for the first problem, or null.
export function validateReading({ date, slot, value }, today) {
  if (isBlank(date)) return { field: 'date', message: MESSAGES.dateMissing };
  if (!isValidDate(date)) return { field: 'date', message: MESSAGES.dateInvalid };
  if (date > today) return { field: 'date', message: MESSAGES.dateFuture };

  if (isBlank(slot)) return { field: 'slot', message: MESSAGES.slotMissing };
  if (!SLOT_KEYS.includes(slot)) return { field: 'slot', message: MESSAGES.slotInvalid };

  if (isBlank(value)) return { field: 'value', message: MESSAGES.valueMissing };
  const text = String(value).trim();
  const n = Number(text);
  if (!/^\d+$/.test(text) || n < GLUCOSE_MIN || n > GLUCOSE_MAX) {
    return { field: 'value', message: MESSAGES.valueRange };
  }
  return null;
}

// The day rules, checked against the readings already shown for that date.
// `otherReadings` must leave out the reading being edited. Form-level (no field), like the server's 409.
export function checkDayRules(otherReadings, slot) {
  if (otherReadings.length >= MAX_READINGS_PER_DAY) {
    return { field: null, message: MESSAGES.dayFull };
  }
  if (otherReadings.some((r) => r.slot === slot)) {
    return { field: 'slot', message: slotTakenMessage(slot) };
  }
  return null;
}

// --- auth (mirrors server/src/validation/auth.js) ---

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailError = (email) =>
  !EMAIL_RE.test(email.trim()) || email.trim().length > 254
    ? { field: 'email', message: 'Enter a valid email address.' }
    : null;

export function validateRegister({ name, email, password }) {
  const n = name.trim();
  if (!n) return { field: 'name', message: 'Name is required.' };
  if (n.length > 50) return { field: 'name', message: 'Name must be at most 50 characters.' };
  const e = emailError(email);
  if (e) return e;
  if (password.length < 8) {
    return { field: 'password', message: 'Password must be at least 8 characters.' };
  }
  if (new TextEncoder().encode(password).length > 72) {
    return { field: 'password', message: 'Password must be at most 72 characters.' };
  }
  return null;
}

export function validateLogin({ email, password }) {
  const e = emailError(email);
  if (e) return e;
  if (!password) return { field: 'password', message: 'Password is required.' };
  return null;
}
