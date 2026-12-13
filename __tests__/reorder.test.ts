import { dropTarget, HEADER_ID, landingOffset, shiftsFor, type FlatEl } from '../src/logic/reorder';

// Rows are 46 tall. Header block is 100 tall (72 spacing + label).
const row = (id: string, today: boolean, done: boolean, y: number): FlatEl => ({ id, kind: 'row', today, done, y, h: 46 });
const els: FlatEl[] = [
  row('a1', true, false, 0),
  row('a2', true, false, 46),
  row('a3', true, true, 92),
  { id: HEADER_ID, kind: 'header', today: false, done: false, y: 138, h: 100 },
  row('b1', false, false, 238),
  row('b2', false, false, 284),
  row('b3', false, true, 330),
];

describe('dropTarget', () => {
  it('keeps position when barely moved', () => {
    const t = dropTarget(els, 'a1', 23 + 5);
    expect(t).toEqual({ toToday: true, beforeId: 'a2', slot: 1 });
    expect(shiftsFor(els, 'a1', t.slot, 46)).toEqual({});
    expect(landingOffset(els, 'a1', t.slot)).toBe(0);
  });

  it('moves down within Today, before done items', () => {
    const t = dropTarget(els, 'a1', 80);
    expect(t).toEqual({ toToday: true, beforeId: null, slot: 2 });
    expect(shiftsFor(els, 'a1', t.slot, 46)).toEqual({ a2: -46 });
    expect(landingOffset(els, 'a1', t.slot)).toBe(46);
  });

  it('moves from Today into On your mind', () => {
    const t = dropTarget(els, 'a1', 290);
    expect(t).toEqual({ toToday: false, beforeId: 'b2', slot: 5 });
    expect(shiftsFor(els, 'a1', t.slot, 46)).toEqual({ a2: -46, a3: -46, [HEADER_ID]: -46, b1: -46 });
    expect(landingOffset(els, 'a1', t.slot)).toBe(238);
  });

  it('goes to the end of On your mind open items when dropped at the bottom', () => {
    const t = dropTarget(els, 'b1', 1000);
    expect(t).toEqual({ toToday: false, beforeId: null, slot: 6 });
    expect(shiftsFor(els, 'b1', t.slot, 46)).toEqual({ b2: -46 });
  });

  it('moves from On your mind up into Today', () => {
    const t = dropTarget(els, 'b2', 10);
    expect(t).toEqual({ toToday: true, beforeId: 'a1', slot: 0 });
    expect(shiftsFor(els, 'b2', t.slot, 46)).toEqual({ a1: 46, a2: 46, a3: 46, [HEADER_ID]: 46, b1: 46 });
    expect(landingOffset(els, 'b2', t.slot)).toBe(-284);
  });

  it('dropping between the header and Today lands at the end of Today open items', () => {
    const t = dropTarget(els, 'b1', 150);
    expect(t).toEqual({ toToday: true, beforeId: null, slot: 2 });
    expect(landingOffset(els, 'b1', t.slot)).toBe(92 - 238);
  });
});
