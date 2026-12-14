// Date helpers and the natural language date parser.
// Ported from the web prototype (core.js parseDate / fmtDue) with the same rules.

export type DateKey = string; // YYYY-MM-DD in local time

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(k: DateKey): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** The app's notion of "today": the local date plus a test offset in days. */
export function appToday(offset = 0, now: Date = new Date()): Date {
  return addDays(startOfDay(now), offset);
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type ParsedDate = {
  /** Due date key. */
  due: DateKey;
  /** The text with the date phrase removed. */
  clean: string;
  /** The phrase that was recognised, as typed. */
  phrase: string;
};

type Rule = {
  re: RegExp;
  fn: (m: RegExpMatchArray) => Date | null;
  /** When true, the phrase only counts after a lead-in such as "by", "on" or "due". */
  needsLead?: boolean;
};

const LEAD =
  '(?:(?:to be (?:completed|done|finished) (?:on|by)|due(?: on| by)?|by|on|before|for|complete by|finish by)\\s+)';

/**
 * Finds a date phrase in free text. `today` is the reference day (midnight, local).
 * Returns null when nothing is found.
 */
export function parseDate(text: string, today: Date = appToday()): ParsedDate | null {
  const t0 = startOfDay(today);

  const wk = (w: string): Date => {
    const i = DAYS.indexOf(w.slice(0, 3));
    let n = (i - t0.getDay() + 7) % 7;
    if (n === 0) n = 7;
    return addDays(t0, n);
  };
  const md = (mo: number, d: number): Date | null => {
    if (mo < 0 || d < 1 || d > 31) return null;
    let x = new Date(t0.getFullYear(), mo, d);
    if (x.getMonth() !== mo) return null; // e.g. Feb 31
    if (x < t0) x = new Date(t0.getFullYear() + 1, mo, d);
    return x;
  };

  const rules: Rule[] = [
    { re: /day after tomorrow/, fn: () => addDays(t0, 2) },
    { re: /(?:today|tonight|this evening)/, fn: () => t0 },
    { re: /(?:tomorrow|tmrw|tmr)/, fn: () => addDays(t0, 1) },
    {
      re: /in (\d{1,2}) (day|days|week|weeks)/,
      fn: m => addDays(t0, Number(m[1]) * (m[2][0] === 'w' ? 7 : 1)),
    },
    { re: /next week/, fn: () => addDays(t0, (8 - t0.getDay()) % 7 || 7) },
    { re: /(?:this )?weekend/, fn: () => addDays(t0, ((6 - t0.getDay()) + 7) % 7 || 0) },
    {
      re: /(next |this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)/,
      fn: m => wk(m[2]),
    },
    { re: /(next |this )?(sun|mon|tues|tue|wed|thurs|thu|fri|sat)/, fn: m => wk(m[2]), needsLead: true },
    {
      re: /(\d{1,2})(?:st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/,
      fn: m => md(MON.indexOf(m[2]), Number(m[1])),
    },
    {
      re: /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?/,
      fn: m => md(MON.indexOf(m[1]), Number(m[2])),
    },
    {
      re: /the (\d{1,2})(?:st|nd|rd|th)/,
      fn: m => {
        const day = Number(m[1]);
        if (day < 1 || day > 31) return null;
        let d = new Date(t0.getFullYear(), t0.getMonth(), day);
        if (d < t0) d = new Date(t0.getFullYear(), t0.getMonth() + 1, day);
        return d;
      },
    },
  ];

  const low = text.toLowerCase();
  for (const rule of rules) {
    const lead = rule.needsLead ? LEAD : LEAD + '?';
    const full = new RegExp('(^|\\s)' + lead + rule.re.source + '(?=$|[\\s,.!?])', 'i');
    const m = low.match(full);
    if (!m || m.index === undefined) continue;
    const inner = m[0].match(new RegExp(rule.re.source, 'i'));
    if (!inner) continue;
    const d = rule.fn(inner);
    if (!d || isNaN(d.getTime())) continue;
    const start = m.index + m[1].length;
    const end = m.index + m[0].length;
    const clean = (text.slice(0, start) + text.slice(end))
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/[\s,]+$/, '')
      .trim();
    return { due: toKey(d), clean, phrase: text.slice(start, end) };
  }
  return null;
}

/** Whole days from today to the key (negative when in the past). */
export function daysFrom(k: DateKey, today: Date = appToday()): number {
  return Math.round((fromKey(k).getTime() - startOfDay(today).getTime()) / 864e5);
}

/**
 * Short due label: "Today", "Tomorrow", "Fri" (within 6 days), else "Dec 20".
 * Long form (for the add bar chip): "Today", "Tomorrow", "Friday", else "Sun, Dec 20".
 */
export function fmtDue(k: DateKey | null | undefined, today: Date = appToday(), long = false): string {
  if (!k) return '';
  const d = fromKey(k);
  const n = daysFrom(k, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n > 1 && n < 7) return long ? DAY_LONG[d.getDay()] : DAY_SHORT[d.getDay()];
  const md = `${MON_SHORT[d.getMonth()]} ${d.getDate()}`;
  return long ? `${DAY_SHORT[d.getDay()]}, ${md}` : md;
}

/** Keys for the next `count` days starting today. */
export function nextDays(today: Date = appToday(), count = 14): DateKey[] {
  return Array.from({ length: count }, (_, i) => toKey(addDays(startOfDay(today), i)));
}
