const { isValidDate, todayIn, addDays } = require('../src/utils/dates');

describe('todayIn', () => {
  it('uses the given timezone, not UTC', () => {
    // 19:00 UTC on 28 Nov is 00:30 on 29 Nov in India.
    const now = new Date('2026-11-28T19:00:00Z');
    expect(todayIn('UTC', now)).toBe('2026-11-28');
    expect(todayIn('Asia/Kolkata', now)).toBe('2026-11-29');
  });

  it('is still the same day in India just before midnight IST', () => {
    expect(todayIn('Asia/Kolkata', new Date('2026-11-28T18:29:59Z'))).toBe('2026-11-28');
  });
});

describe('addDays', () => {
  it.each([
    ['2026-11-28', 1, '2026-11-29'],
    ['2026-11-30', 1, '2026-12-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2028-03-01', -1, '2028-02-29'],
  ])('%s %+d day → %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});

describe('isValidDate', () => {
  it.each(['2026-11-28', '2024-02-29', '2000-02-29', '0001-01-01'])('accepts %s', (d) => {
    expect(isValidDate(d)).toBe(true);
  });

  it.each(['2026-02-29', '1900-02-29', '2026-04-31', '2026-1-5', '', null, 20261128])(
    'rejects %p',
    (d) => {
      expect(isValidDate(d)).toBe(false);
    },
  );
});
