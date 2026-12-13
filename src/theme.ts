export type Mode = 'light' | 'dark';

export type Theme = {
  mode: Mode;
  bg: string;
  ink: string;
  muted: string;
  faint: string;
  soft: string;
  /** Text colour for rows in "On your mind" (ink mixed 78% into the background). */
  inkSoft: string;
  hair: string;
  glassTint: string;
  rim: string;
  shadow: string;
  green: string;
  red: string;
};

export const GREEN = '#34C759';
export const RED = '#FF3B30';

export const light: Theme = {
  mode: 'light',
  bg: '#FFFFFF',
  ink: '#1D1D1F',
  muted: '#8E8E93',
  faint: '#D1D1D6',
  soft: '#F5F5F7',
  inkSoft: '#4F4F51',
  hair: 'rgba(0,0,0,0.08)',
  glassTint: 'rgba(255,255,255,0.55)',
  rim: 'rgba(255,255,255,0.9)',
  shadow: 'rgba(0,0,0,0.16)',
  green: GREEN,
  red: RED,
};

export const dark: Theme = {
  mode: 'dark',
  bg: '#161618',
  ink: '#F2F2F4',
  muted: '#8A8A8F',
  faint: '#3D3D41',
  soft: '#1F1F22',
  inkSoft: '#C2C2C4',
  hair: 'rgba(255,255,255,0.10)',
  glassTint: 'rgba(44,44,48,0.55)',
  rim: 'rgba(255,255,255,0.20)',
  shadow: 'rgba(0,0,0,0.55)',
  green: GREEN,
  red: RED,
};

export const themeFor = (m: Mode) => (m === 'dark' ? dark : light);
