import { escapeCsv, toCsv } from './csv';
import { addDays, defaultPayDate, isMonday, lastDayOfPeriod, startOfWeek } from './date.utils';

describe('csv', () => {
  it('escapes commas, quotes and newlines', () => {
    expect(escapeCsv('plain')).toBe('plain');
    expect(escapeCsv('a,b')).toBe('"a,b"');
    expect(escapeCsv('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsv(null)).toBe('');
  });

  it('builds a header row and one line per record', () => {
    const csv = toCsv(
      [
        { name: "Liam O'Connor", net: 1234.5 },
        { name: 'Smith, Jane', net: 10 },
      ],
      [
        { header: 'Name', value: (r) => r.name },
        { header: 'Net', value: (r) => r.net.toFixed(2) },
      ],
    );
    expect(csv.split('\r\n')).toEqual(['Name,Net', "Liam O'Connor,1234.50", '"Smith, Jane",10.00']);
  });
});

describe('date utils', () => {
  it('finds the Monday of a week', () => {
    expect(startOfWeek('2026-11-11')).toBe('2026-11-09');
    expect(startOfWeek('2026-11-09')).toBe('2026-11-09');
    expect(startOfWeek('2026-11-15')).toBe('2026-11-09');
    expect(isMonday('2026-11-09')).toBeTrue();
  });

  it('adds days across month boundaries', () => {
    expect(addDays('2026-10-30', 3)).toBe('2026-11-02');
  });

  it('computes the last day and default pay date of a period', () => {
    expect(lastDayOfPeriod('2026-02')).toBe('2026-02-28');
    expect(lastDayOfPeriod('2026-10')).toBe('2026-10-31');
    // 31 Oct 2026 is a Saturday -> Friday 30th
    expect(defaultPayDate('2026-10')).toBe('2026-10-30');
  });
});
