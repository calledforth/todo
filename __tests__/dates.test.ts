import { addDays, fmtDue, nextDays, parseDate, toKey } from '../src/logic/dates';

// Sunday, Dec 13 2026
const SUN = new Date(2026, 11, 13);
// Wednesday, Dec 9 2026
const WED = new Date(2026, 11, 9);
const k = (y: number, m: number, d: number) => toKey(new Date(y, m - 1, d));

describe('parseDate', () => {
  it('strips "by friday"', () => {
    expect(parseDate('Send invoice by friday', SUN)).toEqual({
      due: k(2026, 12, 18),
      clean: 'Send invoice',
      phrase: 'by friday',
    });
  });

  it('handles "to be completed on 20th dec"', () => {
    const p = parseDate('Pay rent to be completed on 20th dec', SUN);
    expect(p?.due).toBe(k(2026, 12, 20));
    expect(p?.clean).toBe('Pay rent');
  });

  it('handles tomorrow, tmrw and day after tomorrow', () => {
    expect(parseDate('Call mom tomorrow', SUN)).toMatchObject({ due: k(2026, 12, 14), clean: 'Call mom' });
    expect(parseDate('tmrw gym', SUN)).toMatchObject({ due: k(2026, 12, 14), clean: 'gym' });
    expect(parseDate('Ship it day after tomorrow', SUN)).toMatchObject({ due: k(2026, 12, 15), clean: 'Ship it' });
  });

  it('handles today and tonight', () => {
    expect(parseDate('Write copy today', SUN)).toMatchObject({ due: k(2026, 12, 13), clean: 'Write copy' });
    expect(parseDate('Movie tonight', SUN)).toMatchObject({ due: k(2026, 12, 13), clean: 'Movie' });
  });

  it('handles "in 3 days" and "in 2 weeks"', () => {
    expect(parseDate('Follow up in 3 days', SUN)).toMatchObject({ due: k(2026, 12, 16), clean: 'Follow up' });
    expect(parseDate('Review in 2 weeks', SUN)).toMatchObject({ due: k(2026, 12, 27), clean: 'Review' });
  });

  it('handles "next week" as next Monday', () => {
    expect(parseDate('Plan sprint next week', SUN)?.due).toBe(k(2026, 12, 14));
    expect(parseDate('Plan sprint next week', WED)?.due).toBe(k(2026, 12, 14));
  });

  it('handles "this weekend" as the coming Saturday', () => {
    expect(parseDate('Clean the garage this weekend', WED)).toMatchObject({
      due: k(2026, 12, 12),
      clean: 'Clean the garage',
    });
    expect(parseDate('Hike weekend', SUN)?.due).toBe(k(2026, 12, 19));
  });

  it('handles month and day in both orders', () => {
    expect(parseDate('Buy gifts dec 24', SUN)).toMatchObject({ due: k(2026, 12, 24), clean: 'Buy gifts' });
    expect(parseDate('Taxes on 5 jan', SUN)).toMatchObject({ due: k(2027, 1, 5), clean: 'Taxes' });
    expect(parseDate('Dentist December 1st', SUN)?.due).toBe(k(2027, 12, 1));
  });

  it('handles "the 5th"', () => {
    expect(parseDate('Pay card the 5th', SUN)).toMatchObject({ due: k(2027, 1, 5), clean: 'Pay card' });
    expect(parseDate('Pay card the 20th', SUN)?.due).toBe(k(2026, 12, 20));
  });

  it('handles full weekday names, with or without lead-in', () => {
    expect(parseDate('Team lunch thursday', SUN)?.due).toBe(k(2026, 12, 17));
    expect(parseDate('Team lunch on next tuesday', SUN)?.due).toBe(k(2026, 12, 15));
    // Same weekday as today means next week.
    expect(parseDate('Groceries sunday', SUN)?.due).toBe(k(2026, 12, 20));
  });

  it('only treats short weekdays as dates after by/on/due', () => {
    expect(parseDate('sat on the couch', SUN)).toBeNull();
    expect(parseDate('Wed plans', SUN)).toBeNull();
    expect(parseDate('Return books by sat', SUN)).toMatchObject({ due: k(2026, 12, 19), clean: 'Return books' });
    expect(parseDate('Report due fri', SUN)).toMatchObject({ due: k(2026, 12, 18), clean: 'Report' });
    expect(parseDate('Standup on mon', SUN)).toMatchObject({ due: k(2026, 12, 14), clean: 'Standup' });
  });

  it('does not match inside words', () => {
    expect(parseDate('Send money to Sam', SUN)).toBeNull();
    expect(parseDate('Read up on view transitions', SUN)).toBeNull();
    expect(parseDate('Renew domain', SUN)).toBeNull();
    expect(parseDate('Make the may pole', SUN)).toBeNull();
  });

  it('keeps the original casing of the rest and trims trailing commas', () => {
    expect(parseDate('Email Priya, tomorrow', SUN)?.clean).toBe('Email Priya');
    expect(parseDate('Tomorrow: nothing', SUN)).toBeNull();
    expect(parseDate('TOMORROW Call Bank', SUN)).toMatchObject({ clean: 'Call Bank', phrase: 'TOMORROW' });
  });

  it('can return empty clean text when the whole input is a date', () => {
    expect(parseDate('tomorrow', SUN)).toMatchObject({ due: k(2026, 12, 14), clean: '' });
  });

  it('rejects impossible dates', () => {
    expect(parseDate('Thing feb 31', SUN)).toBeNull();
  });
});

describe('fmtDue', () => {
  it('formats short labels', () => {
    expect(fmtDue(k(2026, 12, 13), SUN)).toBe('Today');
    expect(fmtDue(k(2026, 12, 14), SUN)).toBe('Tomorrow');
    expect(fmtDue(k(2026, 12, 18), SUN)).toBe('Fri');
    expect(fmtDue(k(2026, 12, 19), SUN)).toBe('Sat');
    expect(fmtDue(k(2026, 12, 20), SUN)).toBe('Dec 20');
    expect(fmtDue(k(2027, 1, 5), SUN)).toBe('Jan 5');
  });

  it('formats past dates plainly (no overdue)', () => {
    expect(fmtDue(k(2026, 12, 10), SUN)).toBe('Dec 10');
  });

  it('formats long labels for the add bar chip', () => {
    expect(fmtDue(k(2026, 12, 18), SUN, true)).toBe('Friday');
    expect(fmtDue(k(2026, 12, 20), SUN, true)).toBe('Sun, Dec 20');
    expect(fmtDue(k(2026, 12, 14), SUN, true)).toBe('Tomorrow');
  });

  it('returns empty for no date', () => {
    expect(fmtDue(null, SUN)).toBe('');
  });
});

describe('nextDays', () => {
  it('returns 14 consecutive days starting today', () => {
    const days = nextDays(SUN);
    expect(days).toHaveLength(14);
    expect(days[0]).toBe(k(2026, 12, 13));
    expect(days[13]).toBe(toKey(addDays(SUN, 13)));
    expect(days.map(d => fmtDue(d, SUN)).slice(0, 3)).toEqual(['Today', 'Tomorrow', 'Tue']);
    expect(fmtDue(days[13], SUN)).toBe('Dec 26');
  });
});
