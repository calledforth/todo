import { greeting, periodOf, subtitle } from '../src/logic/copy';

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(greeting(0)).toBe('Late night, Cle.');
    expect(greeting(4)).toBe('Late night, Cle.');
    expect(greeting(5)).toBe('Morning, Cle.');
    expect(greeting(11)).toBe('Morning, Cle.');
    expect(greeting(12)).toBe('Afternoon, Cle.');
    expect(greeting(16)).toBe('Afternoon, Cle.');
    expect(greeting(17)).toBe('Evening, Cle.');
    expect(greeting(23)).toBe('Evening, Cle.');
    expect(periodOf(3)).toBe('late');
  });
});

describe('subtitle', () => {
  it('asks what to get done when Today is empty', () => {
    expect(subtitle(9, 0, 0)).toBe('What do you want to get done today?');
    expect(subtitle(14, 0, 0)).toBe('What do you want to get done this afternoon?');
    expect(subtitle(20, 0, 0)).toBe('Anything for tonight, or call it a day?');
    expect(subtitle(2, 0, 0)).toBe('Anything for tonight, or call it a day?');
  });

  it('nudges to start when nothing is done', () => {
    expect(subtitle(9, 3, 0)).toBe('Pick one and start.');
    expect(subtitle(19, 1, 0)).toBe('Pick one and start.');
  });

  it('stays the same while work is under way, whatever the count', () => {
    const lines = new Set([subtitle(9, 4, 1), subtitle(9, 3, 2), subtitle(9, 1, 4), subtitle(14, 2, 11), subtitle(21, 1, 1)]);
    expect([...lines]).toEqual(['Good progress. Keep going.']);
  });

  it('celebrates when everything is done', () => {
    expect(subtitle(9, 0, 3)).toBe('All done for today. Take the win.');
    expect(subtitle(21, 0, 1)).toBe('All done for today. Take the win.');
  });
});
