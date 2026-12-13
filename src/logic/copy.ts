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

const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/**
 * Subtitle under the greeting.
 * open = open items in Today, done = done items in Today.
 */
export function subtitle(hour: number, open: number, done: number): string {
  const p = periodOf(hour);
  const evening = p === 'evening' || p === 'late';
  if (open + done === 0) {
    if (p === 'morning') return 'What do you want to work on today?';
    if (p === 'afternoon') return 'What do you want to get done this afternoon?';
    return 'Anything for tonight, or call it a day?';
  }
  if (done === 0) {
    if (p === 'morning') return 'Good list. Pick one and start.';
    if (p === 'afternoon') return 'Still time. Pick the next one.';
    return 'Anything else before you wrap up?';
  }
  if (open === 0) return 'All done for today. Add more or take the win.';
  if (evening) return 'Good progress today. Anything else before you wrap up?';
  if (done <= 10) return `${WORDS[done - 1]} down. Keep going.`;
  return 'Good progress. Keep going.';
}
