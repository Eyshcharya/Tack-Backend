// src/facial-analysis/constants/monk-skin-tones.ts

/**
 * Monk Skin Tone Scale (MST)
 * A 10-point skin tone scale developed by Dr. Ellis Monk at Harvard
 * in partnership with Google. More inclusive than the 6-point Fitzpatrick scale.
 *
 * Reference: https://skintone.google/the-scale
 */

export interface MonkSkinTone {
  level: number;
  hexColor: string;
  labColor: { L: number; a: number; b: number };
  description: string;
}

export const MONK_SKIN_TONES: MonkSkinTone[] = [
  {
    level: 1,
    hexColor: '#f6ede4',
    labColor: { L: 94.5, a: 2.1, b: 7.8 },
    description: 'Very Light',
  },
  {
    level: 2,
    hexColor: '#f3e7db',
    labColor: { L: 92.3, a: 3.2, b: 9.5 },
    description: 'Light',
  },
  {
    level: 3,
    hexColor: '#f7ead0',
    labColor: { L: 92.8, a: 2.8, b: 15.2 },
    description: 'Light-Medium',
  },
  {
    level: 4,
    hexColor: '#eadaba',
    labColor: { L: 87.5, a: 4.5, b: 18.3 },
    description: 'Medium-Light',
  },
  {
    level: 5,
    hexColor: '#d7bd96',
    labColor: { L: 78.2, a: 8.1, b: 22.7 },
    description: 'Medium',
  },
  {
    level: 6,
    hexColor: '#a07e56',
    labColor: { L: 55.8, a: 12.4, b: 28.9 },
    description: 'Medium-Tan',
  },
  {
    level: 7,
    hexColor: '#825c43',
    labColor: { L: 43.2, a: 14.8, b: 23.5 },
    description: 'Tan',
  },
  {
    level: 8,
    hexColor: '#604134',
    labColor: { L: 31.5, a: 12.1, b: 15.8 },
    description: 'Dark',
  },
  {
    level: 9,
    hexColor: '#3a312a',
    labColor: { L: 21.8, a: 5.2, b: 8.4 },
    description: 'Very Dark',
  },
  {
    level: 10,
    hexColor: '#292420',
    labColor: { L: 15.2, a: 3.1, b: 5.2 },
    description: 'Deepest',
  },
];

/**
 * Get Monk Skin Tone by level
 */
export function getMonkSkinTone(level: number): MonkSkinTone | undefined {
  return MONK_SKIN_TONES.find((tone) => tone.level === level);
}

/**
 * Get all Monk Skin Tones as a simple map
 */
export function getMonkSkinToneMap(): Record<number, string> {
  return MONK_SKIN_TONES.reduce(
    (acc, tone) => {
      acc[tone.level] = tone.hexColor;
      return acc;
    },
    {} as Record<number, string>,
  );
}
