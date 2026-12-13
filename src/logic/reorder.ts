// Pure geometry for long-press drag reordering.
// The list is rendered as one flat column:
//   [today open..., today done..., HEADER, mind open..., mind done...]

export const HEADER_ID = '__header';

export type FlatEl = {
  id: string;
  kind: 'row' | 'header';
  today: boolean;
  done: boolean;
  /** Top, in list coordinates. */
  y: number;
  h: number;
};

export type DropTarget = {
  toToday: boolean;
  /** Insert before this item id; null = at the end of the section's open items. */
  beforeId: string | null;
  /** Flat index of the element the dragged one is inserted before (els.length = at the end). */
  slot: number;
};

/** Where a dragged row whose centre is at `centerY` would land. */
export function dropTarget(els: FlatEl[], draggedId: string, centerY: number): DropTarget {
  const firstDone = (today: boolean) => {
    const i = els.findIndex(e => e.kind === 'row' && e.today === today && e.done);
    return i;
  };
  const headerIdx = els.findIndex(e => e.kind === 'header');
  for (let i = 0; i < els.length; i++) {
    const e = els[i];
    if (e.id === draggedId) continue;
    if (e.kind === 'row' && e.done) continue;
    if (e.y + e.h / 2 <= centerY) continue;
    if (e.kind === 'header') {
      const fd = firstDone(true);
      return { toToday: true, beforeId: null, slot: fd >= 0 ? fd : headerIdx };
    }
    return { toToday: e.today, beforeId: e.id, slot: i };
  }
  const fd = firstDone(false);
  return { toToday: false, beforeId: null, slot: fd >= 0 ? fd : els.length };
}

/**
 * Vertical shift for every element while the dragged one (height h) would be
 * inserted at `slot`. Returns a map id -> dy for elements that move.
 */
export function shiftsFor(els: FlatEl[], draggedId: string, slot: number, h: number): Record<string, number> {
  const f = els.findIndex(e => e.id === draggedId);
  const out: Record<string, number> = {};
  if (f < 0) return out;
  els.forEach((e, i) => {
    if (i === f) return;
    if (slot > f && i > f && i < slot) out[e.id] = -h;
    else if (slot < f && i >= slot && i < f) out[e.id] = h;
  });
  return out;
}

/** Offset from the dragged row's original top to its landing top. */
export function landingOffset(els: FlatEl[], draggedId: string, slot: number): number {
  const f = els.findIndex(e => e.id === draggedId);
  if (f < 0) return 0;
  const d = els[f];
  if (slot > f + 1) {
    // Everything between moves up by d.h; we land right after element slot-1.
    const prev = els[slot - 1];
    return prev.y + prev.h - d.h - d.y;
  }
  if (slot < f) {
    return els[slot].y - d.y;
  }
  return 0;
}
