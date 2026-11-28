const { isValidDate, todayIn, addDays, getReportRanges } = require('../src/utils/dates');

describe('getReportRanges', () => {
  it.each([
    ['mid-month', '2026-10-15', ['2026-10-01', '2026-10-15'], ['2026-09-01', '2026-09-30']],
    [
      'the 1st of a month',
      '2026-10-01',
      ['2026-10-01', '2026-10-01'],
      ['2026-09-01', '2026-09-30'],
    ],
    [
      'the last day of a month',
      '2026-10-31',
      ['2026-10-01', '2026-10-31'],
      ['2026-09-01', '2026-09-30'],
    ],
    [
      'January, so December of the previous year',
      '2027-01-31',
      ['2027-01-01', '2027-01-31'],
      ['2026-12-01', '2026-12-31'],
    ],
    ['1 January', '2027-01-01', ['2027-01-01', '2027-01-01'], ['2026-12-01', '2026-12-31']],
    [
      'March in a leap year, so a 29-day February',
      '2028-03-10',
      ['2028-03-01', '2028-03-10'],
      ['2028-02-01', '2028-02-29'],
    ],
    [
      '31 March, so a 28-day February',
      '2026-03-31',
      ['2026-03-01', '2026-03-31'],
      ['2026-02-01', '2026-02-28'],
    ],
    [
      'March 2100, not a leap year',
      '2100-03-01',
      ['2100-03-01', '2100-03-01'],
      ['2100-02-01', '2100-02-28'],
    ],
    [
      'May, so a 30-day April',
      '2026-05-20',
      ['2026-05-01', '2026-05-20'],
      ['2026-04-01', '2026-04-30'],
    ],
  ])('%s (%s)', (_label, date, monthToDate, previousMonth) => {
    expect(getReportRanges(date)).toEqual({ daily: [date, date], monthToDate, previousMonth });
  });
});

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
