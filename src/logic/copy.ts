// Greeting and subtitle copy.

export type Period = 'late' | 'morning' | 'afternoon' | 'evening';

export function periodOf(hour: number): Period {
  if (hour < 5) return 'late';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function greeting(hour: number, name = 'Cle'): string {
  const p = periodOf(hour);
  const word = p === 'late' ? 'Late night' : p === 'morning' ? 'Morning' : p === 'afternoon' ? 'Afternoon' : 'Evening';
  return `${word}, ${name}.`;
}

/**
 * Subtitle under the greeting. It names the state of Today, not a running
 * count, so it changes only when that state changes (empty, not started,
 * under way, all done), never on every check-off.
 * open = open items in Today, done = done items in Today.
 */
export function subtitle(hour: number, open: number, done: number): string {
  const p = periodOf(hour);
  if (open + done === 0) {
    if (p === 'morning') return 'What do you want to get done today?';
    if (p === 'afternoon') return 'What do you want to get done this afternoon?';
    return 'Anything for tonight, or call it a day?';
  }
  if (open === 0) return 'All done for today. Take the win.';
  if (done === 0) return 'Pick one and start.';
  return 'Good progress. Keep going.';
}
