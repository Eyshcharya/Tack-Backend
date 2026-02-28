export const FASHION_INTERESTS = [
  'streetwear',
  'minimalist',
  'vintage',
  'athleisure',
  'bohemian',
  'preppy',
  'avant-garde',
  'classic',
  'grunge',
  'cottagecore',
  'techwear',
  'y2k',
  'old-money',
  'dark-academia',
  'coastal',
] as const;

export type FashionInterest = (typeof FASHION_INTERESTS)[number];

export const BODY_TYPES = [
  'ectomorph',
  'mesomorph',
  'endomorph',
  'rectangle',
  'triangle',
  'inverted-triangle',
  'hourglass',
  'oval',
] as const;

export type BodyType = (typeof BODY_TYPES)[number];

export const HAIR_TYPES = ['straight', 'curly', 'wavy'] as const;
export type HairType = (typeof HAIR_TYPES)[number];

export const MAX_FASHION_INTERESTS = 5;
export const HEIGHT_MIN = 100;
export const HEIGHT_MAX = 250;
