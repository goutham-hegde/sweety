const { validateReading } = require('../src/validation/reading');

const TODAY = '2026-11-28';
const ok = { date: '2026-11-27', slot: 'after_lunch', value: 120 };
const check = (override) => validateReading({ ...ok, ...override }, TODAY);

const MSG = {
  valueMissing: 'Please enter a glucose value.',
  valueRange: 'Value must be between 40 and 600 mg/dl.',
  dateFuture: 'Date cannot be in the future.',
  dateMissing: 'Date is required.',
  dateInvalid: 'Date must be a valid date (YYYY-MM-DD).',
  slotMissing: 'Slot is required.',
  slotInvalid:
    'Slot must be one of: Morning (fasting), After breakfast, After lunch, After dinner.',
};

describe('validateReading', () => {
  it('accepts a valid reading and returns the cleaned values', () => {
    expect(check({})).toEqual({ reading: ok });
  });

  it.each([
    ['40 (lowest allowed)', 40, 40],
    ['600 (highest allowed)', 600, 600],
    ['a digit string', '120', 120],
    ['a digit string with spaces', ' 120 ', 120],
    ['120.0 (an integer in JSON)', 120.0, 120],
  ])('accepts value %s', (_label, value, expected) => {
    expect(check({ value }).reading.value).toBe(expected);
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['an empty string', ''],
    ['only spaces', '   '],
  ])('rejects a missing value (%s)', (_label, value) => {
    expect(check({ value })).toEqual({ error: { field: 'value', message: MSG.valueMissing } });
  });

  it.each([
    ['39', 39],
    ['601', 601],
    ['0', 0],
    ['-100', -100],
    ['120.5', 120.5],
    ['"120.5"', '120.5'],
    ['"abc"', 'abc'],
    ['"12abc"', '12abc'],
    ['"1e2"', '1e2'],
    ['true', true],
    ['an array', [120]],
    ['an object', { v: 120 }],
    ['NaN', NaN],
    ['Infinity', Infinity],
  ])('rejects value %s as out of range', (_label, value) => {
    expect(check({ value })).toEqual({ error: { field: 'value', message: MSG.valueRange } });
  });

  it('accepts today', () => {
    expect(check({ date: TODAY }).reading).toBeDefined();
  });

  it('rejects tomorrow', () => {
    expect(check({ date: '2026-11-29' })).toEqual({
      error: { field: 'date', message: MSG.dateFuture },
    });
  });

  it.each([
    ['missing', undefined, MSG.dateMissing],
    ['empty', '', MSG.dateMissing],
    ['not a date', 'yesterday', MSG.dateInvalid],
    ['in another format', '27/11/2026', MSG.dateInvalid],
    ['a non-existent day', '2026-02-29', MSG.dateInvalid],
    ['month 13', '2026-13-01', MSG.dateInvalid],
    ['day 0', '2026-11-00', MSG.dateInvalid],
    ['year 0000', '0000-01-01', MSG.dateInvalid],
    ['with a time', '2026-11-27T10:00:00Z', MSG.dateInvalid],
    ['a number', 20261127, MSG.dateInvalid],
  ])('rejects a date that is %s', (_label, date, message) => {
    expect(check({ date })).toEqual({ error: { field: 'date', message } });
  });

  it('accepts 29 Feb in a leap year', () => {
    expect(validateReading({ ...ok, date: '2024-02-29' }, TODAY).reading).toBeDefined();
  });

  it.each([
    ['missing', undefined, MSG.slotMissing],
    ['empty', '', MSG.slotMissing],
    ['unknown', 'snack', MSG.slotInvalid],
    ['the label instead of the key', 'After lunch', MSG.slotInvalid],
    ['in the wrong case', 'AFTER_LUNCH', MSG.slotInvalid],
  ])('rejects a slot that is %s', (_label, slot, message) => {
    expect(check({ slot })).toEqual({ error: { field: 'slot', message } });
  });

  it('reports the first problem in form order (date, slot, value)', () => {
    expect(validateReading({}, TODAY).error.field).toBe('date');
    expect(validateReading({ date: ok.date }, TODAY).error.field).toBe('slot');
  });

  it('handles a missing body', () => {
    expect(validateReading(undefined, TODAY).error.field).toBe('date');
  });
});
