// Shared seek times for the hero constellation, mirroring HOLD/MORPHS in
// vendored hero.js. Each value is the mid-hold of a formation — the settled
// pose before the next morph begins.
export const FORM_MID = [0.75, 3.1, 5.25, 7.4, 9.65, 12.1, 14.7] as const;

export const FORM_NAMES = [
  'open',
  'eeg',
  'meg',
  'ieeg',
  'fmri',
  'fnirs',
  'mix',
] as const;

export type HeroLayer = 'occ' | 'dig' | 'pts' | 'lit';
