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
  it('asks what to work on when Today is empty', () => {
    expect(subtitle(9, 0, 0)).toBe('What do you want to work on today?');
    expect(subtitle(14, 0, 0)).toBe('What do you want to get done this afternoon?');
    expect(subtitle(20, 0, 0)).toBe('Anything for tonight, or call it a day?');
    expect(subtitle(2, 0, 0)).toBe('Anything for tonight, or call it a day?');
  });

  it('nudges to start when nothing is done', () => {
    expect(subtitle(9, 3, 0)).toBe('Good list. Pick one and start.');
    expect(subtitle(14, 3, 0)).toBe('Still time. Pick the next one.');
    expect(subtitle(19, 3, 0)).toBe('Anything else before you wrap up?');
    expect(subtitle(1, 3, 0)).toBe('Anything else before you wrap up?');
  });

  it('counts progress with words up to ten', () => {
    expect(subtitle(9, 2, 1)).toBe('One down. Keep going.');
    expect(subtitle(14, 2, 2)).toBe('Two down. Keep going.');
    expect(subtitle(10, 1, 10)).toBe('Ten down. Keep going.');
    expect(subtitle(10, 1, 11)).toBe('Good progress. Keep going.');
    expect(subtitle(18, 1, 2)).toBe('Good progress today. Anything else before you wrap up?');
  });

  it('celebrates when everything is done', () => {
    expect(subtitle(9, 0, 3)).toBe('All done for today. Add more or take the win.');
    expect(subtitle(21, 0, 1)).toBe('All done for today. Add more or take the win.');
  });
});
