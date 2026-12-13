// Pure state and reducer for To Do. No React, no storage: easy to test.
import { addDays, appToday, toKey, type DateKey } from './dates';

export type Item = {
  id: string;
  text: string;
  /** true: in Today. false: in "On your mind". */
  today: boolean;
  done: boolean;
  due: DateKey | null;
};

export type State = {
  version: 1;
  /** The app day the list was last rolled over to. */
  day: DateKey;
  /** Days added to the real date, for "Simulate next day". */
  offset: number;
  /**
   * Display order. Within a section, open items show first in array order,
   * then done items in array order.
   */
  items: Item[];
};

export type Action =
  | { type: 'add'; item: Item }
  | { type: 'toggle'; id: string }
  | { type: 'moveToToday'; id: string }
  | { type: 'delete'; id: string }
  | { type: 'restore'; item: Item; index: number }
  | { type: 'edit'; id: string; text: string; due: DateKey | null; today?: boolean }
  | { type: 'reorder'; id: string; toToday: boolean; beforeId: string | null }
  | { type: 'rollover'; now?: Date }
  | { type: 'nextDay'; now?: Date }
  | { type: 'reset'; now?: Date }
  | { type: 'replace'; state: State };

let counter = 0;
export function makeId(): string {
  counter = (counter + 1) % 1e6;
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + counter.toString(36);
}

export function newItem(text: string, due: DateKey | null, today: boolean): Item {
  return { id: makeId(), text: text.trim(), today, done: false, due: due ?? null };
}

/** A fresh, empty list. */
export function empty(now: Date = new Date()): State {
  return { version: 1, day: toKey(appToday(0, now)), offset: 0, items: [] };
}

/** Sample list, used by tests only. */
export function seed(now: Date = new Date()): State {
  const t0 = appToday(0, now);
  const it = (id: string, text: string, today: boolean, done = false, due: DateKey | null = null): Item => ({
    id,
    text,
    today,
    done,
    due,
  });
  return {
    version: 1,
    day: toKey(t0),
    offset: 0,
    items: [
      it('a1', 'Reply to the client about the landing page', true),
      it('a2', 'Write onboarding copy', true),
      it('a3', 'Gym', true, true),
      it('b1', 'Renew domain', false, false, toKey(addDays(t0, 4))),
      it('b2', 'Read up on view transitions', false),
      it('b3', 'Book a haircut', false),
      it('b4', 'Sketch the app icon', false),
      it('b5', 'Back up the laptop', false),
    ],
  };
}

const openFirst = (list: Item[]) => [...list.filter(i => !i.done), ...list.filter(i => i.done)];

export function todayItems(s: State): Item[] {
  return openFirst(s.items.filter(i => i.today));
}

export function mindItems(s: State): Item[] {
  return openFirst(s.items.filter(i => !i.today));
}

export function counts(s: State) {
  const t = s.items.filter(i => i.today);
  return { open: t.filter(i => !i.done).length, done: t.filter(i => i.done).length };
}

/**
 * New day: done items are removed, open Today items move to the top of
 * "On your mind" (keeping their order). Today starts empty.
 */
export function rollover(s: State, now: Date = new Date()): State {
  const k = toKey(appToday(s.offset, now));
  if (s.day === k) return s;
  const open = s.items.filter(i => !i.done);
  const fromToday = open.filter(i => i.today).map(i => ({ ...i, today: false }));
  const rest = open.filter(i => !i.today);
  return { ...s, day: k, items: [...fromToday, ...rest] };
}

function moveToEnd(items: Item[], id: string, patch: Partial<Item>): Item[] {
  const it = items.find(i => i.id === id);
  if (!it) return items;
  return [...items.filter(i => i.id !== id), { ...it, ...patch }];
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'add': {
      if (!a.item.text.trim()) return s;
      // Today: added at the bottom of Today's open items. On your mind: at the top.
      if (a.item.today) return { ...s, items: [...s.items, a.item] };
      return { ...s, items: [a.item, ...s.items] };
    }
    case 'toggle': {
      const it = s.items.find(i => i.id === a.id);
      if (!it) return s;
      // Completed items go to the bottom of their section; reopened items go to
      // the bottom of the open items of their section.
      return { ...s, items: moveToEnd(s.items, a.id, { done: !it.done }) };
    }
    case 'moveToToday': {
      const it = s.items.find(i => i.id === a.id);
      if (!it || it.today) return s;
      return { ...s, items: moveToEnd(s.items, a.id, { today: true }) };
    }
    case 'delete':
      return { ...s, items: s.items.filter(i => i.id !== a.id) };
    case 'restore': {
      if (s.items.some(i => i.id === a.item.id)) return s;
      const items = [...s.items];
      items.splice(Math.max(0, Math.min(a.index, items.length)), 0, a.item);
      return { ...s, items };
    }
    case 'edit': {
      const text = a.text.trim();
      if (!text) return reducer(s, { type: 'delete', id: a.id });
      const it = s.items.find(i => i.id === a.id);
      if (!it) return s;
      const today = a.today ?? it.today;
      if (today === it.today) {
        return { ...s, items: s.items.map(i => (i.id === a.id ? { ...i, text, due: a.due } : i)) };
      }
      const moved = { ...it, text, due: a.due, today };
      const rest = s.items.filter(i => i.id !== a.id);
      // Into Today: bottom of Today's open items. Into On your mind: the top.
      return { ...s, items: today ? [...rest, moved] : [moved, ...rest] };
    }
    case 'reorder': {
      const it = s.items.find(i => i.id === a.id);
      if (!it || a.id === a.beforeId) return s;
      const moved = { ...it, today: a.toToday };
      const items = s.items.filter(i => i.id !== a.id);
      const at = a.beforeId ? items.findIndex(i => i.id === a.beforeId) : -1;
      if (at < 0) items.push(moved);
      else items.splice(at, 0, moved);
      return { ...s, items };
    }
    case 'rollover':
      return rollover(s, a.now);
    case 'nextDay':
      return rollover({ ...s, offset: s.offset + 1 }, a.now);
    case 'reset':
      return seed(a.now);
    case 'replace':
      return a.state;
    default:
      return s;
  }
}

/** Validates data read from storage. Returns null when unusable. */
export function revive(raw: unknown): State | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<State>;
  if (r.version !== 1 || typeof r.day !== 'string' || !Array.isArray(r.items)) return null;
  const items = r.items
    .filter(i => i && typeof i.id === 'string' && typeof i.text === 'string')
    .map(i => ({
      id: i.id,
      text: i.text,
      today: !!i.today,
      done: !!i.done,
      due: typeof i.due === 'string' ? i.due : null,
    }));
  return { version: 1, day: r.day, offset: typeof r.offset === 'number' ? r.offset : 0, items };
}
