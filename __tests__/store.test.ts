import { addDays, toKey } from '../src/logic/dates';
import {
  counts,
  mindItems,
  newItem,
  reducer,
  revive,
  rollover,
  seed,
  empty,
  todayItems,
  type State,
} from '../src/logic/store';

const NOW = new Date(2026, 11, 13, 9, 0);
const ids = (list: { id: string }[]) => list.map(i => i.id);
const base = () => seed(NOW);

describe('seed', () => {
  it('has the sample items in the right sections', () => {
    const s = base();
    expect(todayItems(s).map(i => i.text)).toEqual([
      'Reply to the client about the landing page',
      'Write onboarding copy',
      'Gym',
    ]);
    expect(todayItems(s)[2].done).toBe(true);
    expect(mindItems(s).map(i => i.text)).toEqual([
      'Renew domain',
      'Read up on view transitions',
      'Book a haircut',
      'Sketch the app icon',
      'Back up the laptop',
    ]);
    expect(mindItems(s)[0].due).toBe(toKey(addDays(new Date(2026, 11, 13), 4)));
    expect(s.day).toBe('2026-12-13');
    expect(counts(s)).toEqual({ open: 2, done: 1 });
  });
});

describe('add', () => {
  it('adds to the bottom of Today open items, above done ones', () => {
    const s = reducer(base(), { type: 'add', item: { ...newItem('New', null, true), id: 'n1' } });
    expect(ids(todayItems(s))).toEqual(['a1', 'a2', 'n1', 'a3']);
  });

  it('adds to the top of On your mind', () => {
    const s = reducer(base(), { type: 'add', item: { ...newItem('Later', '2026-12-20', false), id: 'n2' } });
    expect(ids(mindItems(s))[0]).toBe('n2');
    expect(mindItems(s)[0].due).toBe('2026-12-20');
  });

  it('ignores empty text', () => {
    const s0 = base();
    expect(reducer(s0, { type: 'add', item: newItem('   ', null, true) })).toBe(s0);
  });
});

describe('toggle', () => {
  it('moves a completed item to the bottom of its section', () => {
    const s = reducer(base(), { type: 'toggle', id: 'a1' });
    expect(ids(todayItems(s))).toEqual(['a2', 'a3', 'a1']);
    expect(todayItems(s)[2].done).toBe(true);
  });

  it('reopens to the bottom of the open items', () => {
    let s = reducer(base(), { type: 'toggle', id: 'a3' });
    expect(ids(todayItems(s))).toEqual(['a1', 'a2', 'a3']);
    expect(s.items.find(i => i.id === 'a3')?.done).toBe(false);
    s = reducer(s, { type: 'toggle', id: 'b3' });
    expect(ids(mindItems(s))).toEqual(['b1', 'b2', 'b4', 'b5', 'b3']);
  });
});

describe('moveToToday', () => {
  it('moves an item to the bottom of Today open items', () => {
    const s = reducer(base(), { type: 'moveToToday', id: 'b4' });
    expect(ids(todayItems(s))).toEqual(['a1', 'a2', 'b4', 'a3']);
    expect(ids(mindItems(s))).not.toContain('b4');
  });

  it('is a no-op for items already in Today', () => {
    const s0 = base();
    expect(reducer(s0, { type: 'moveToToday', id: 'a1' })).toBe(s0);
  });
});

describe('delete and restore', () => {
  it('deletes and restores at the same position', () => {
    const s0 = base();
    const index = s0.items.findIndex(i => i.id === 'b2');
    const item = s0.items[index];
    const s1 = reducer(s0, { type: 'delete', id: 'b2' });
    expect(ids(s1.items)).not.toContain('b2');
    const s2 = reducer(s1, { type: 'restore', item, index });
    expect(ids(s2.items)).toEqual(ids(s0.items));
  });

  it('does not restore twice', () => {
    const s0 = base();
    const s1 = reducer(s0, { type: 'restore', item: s0.items[0], index: 3 });
    expect(s1).toBe(s0);
  });
});

describe('empty', () => {
  it('starts with no items', () => {
    expect(empty(NOW).items).toEqual([]);
  });
});

describe('edit', () => {
  it('moves an item into Today at the bottom', () => {
    const s = reducer(base(), { type: 'edit', id: 'b2', text: 'Read', due: null, today: true });
    expect(s.items[s.items.length - 1]).toMatchObject({ id: 'b2', text: 'Read', today: true });
  });
  it('moves an item out of Today to the top of On your mind', () => {
    const s = reducer(base(), { type: 'edit', id: 'a2', text: 'Write', due: null, today: false });
    expect(s.items[0]).toMatchObject({ id: 'a2', today: false });
  });
  it('updates text and due', () => {
    const s = reducer(base(), { type: 'edit', id: 'a2', text: ' Write copy ', due: '2026-12-18' });
    expect(s.items.find(i => i.id === 'a2')).toMatchObject({ text: 'Write copy', due: '2026-12-18' });
  });

  it('empty text deletes', () => {
    const s = reducer(base(), { type: 'edit', id: 'a2', text: '  ', due: null });
    expect(ids(s.items)).not.toContain('a2');
  });
});

describe('reorder', () => {
  it('reorders within Today', () => {
    const s = reducer(base(), { type: 'reorder', id: 'a2', toToday: true, beforeId: 'a1' });
    expect(ids(todayItems(s))).toEqual(['a2', 'a1', 'a3']);
  });

  it('moves from On your mind into Today at a position', () => {
    const s = reducer(base(), { type: 'reorder', id: 'b5', toToday: true, beforeId: 'a2' });
    expect(ids(todayItems(s))).toEqual(['a1', 'b5', 'a2', 'a3']);
    expect(ids(mindItems(s))).toEqual(['b1', 'b2', 'b3', 'b4']);
  });

  it('moves from Today to the end of On your mind', () => {
    const s = reducer(base(), { type: 'reorder', id: 'a1', toToday: false, beforeId: null });
    expect(ids(todayItems(s))).toEqual(['a2', 'a3']);
    expect(ids(mindItems(s))).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'a1']);
  });

  it('moves to the end of Today open items', () => {
    const s = reducer(base(), { type: 'reorder', id: 'b1', toToday: true, beforeId: null });
    expect(ids(todayItems(s))).toEqual(['a1', 'a2', 'b1', 'a3']);
  });
});

describe('rollover', () => {
  it('does nothing on the same day', () => {
    const s0 = base();
    expect(rollover(s0, new Date(2026, 11, 13, 23, 59))).toBe(s0);
  });

  it('on a new day removes done items and moves open Today items to the top of On your mind', () => {
    const s = rollover(base(), new Date(2026, 11, 14, 7, 0));
    expect(s.day).toBe('2026-12-14');
    expect(todayItems(s)).toEqual([]);
    expect(ids(mindItems(s))).toEqual(['a1', 'a2', 'b1', 'b2', 'b3', 'b4', 'b5']);
    expect(ids(s.items)).not.toContain('a3');
  });

  it('removes done items from On your mind too, and keeps due dates', () => {
    let s = reducer(base(), { type: 'toggle', id: 'b2' });
    s = rollover(s, new Date(2026, 11, 15));
    expect(ids(s.items)).not.toContain('b2');
    expect(s.items.find(i => i.id === 'b1')?.due).toBe('2026-12-17');
  });

  it('nextDay advances the offset and rolls over', () => {
    const s = reducer(base(), { type: 'nextDay', now: NOW });
    expect(s.offset).toBe(1);
    expect(s.day).toBe('2026-12-14');
    expect(todayItems(s)).toEqual([]);
    // Another simulated day: everything stays in On your mind.
    const s2 = reducer(reducer(s, { type: 'moveToToday', id: 'b3' }), { type: 'nextDay', now: NOW });
    expect(s2.offset).toBe(2);
    expect(ids(mindItems(s2))[0]).toBe('b3');
  });

  it('reset returns the sample', () => {
    const s = reducer(reducer(base(), { type: 'nextDay', now: NOW }), { type: 'reset', now: NOW });
    expect(s).toEqual(base());
  });
});

describe('revive', () => {
  it('accepts valid stored state and rejects junk', () => {
    const s0: State = base();
    expect(revive(JSON.parse(JSON.stringify(s0)))).toEqual(s0);
    expect(revive(null)).toBeNull();
    expect(revive({ version: 2 })).toBeNull();
    expect(revive({ version: 1, day: '2026-12-13', items: [{ id: 'x' }, { id: 'y', text: 'ok' }] })?.items).toEqual([
      { id: 'y', text: 'ok', today: false, done: false, due: null },
    ]);
  });
});
