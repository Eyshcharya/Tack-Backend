// src/facial-analysis/constants/color-palettes.ts

/**
 * Seasonal Color Analysis Palettes
 * Based on the 12-season color analysis system
 */

export type Season = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
export type Undertone = 'WARM' | 'COOL' | 'NEUTRAL';

export interface ColorPalette {
  season: Season;
  subSeason: string;
  undertone: Undertone;
  characteristics: string[];
  bestColors: string[];
  colorsToAvoid: string[];
  metals: string[];
  neutrals: string[];
}

/**
 * 12-Season Color Palettes
 */
export const COLOR_PALETTES: Record<string, ColorPalette> = {
  // SPRING - Warm undertone, bright and clear colors
  LIGHT_SPRING: {
    season: 'SPRING',
    subSeason: 'Light Spring',
    undertone: 'WARM',
    characteristics: ['Light', 'Warm', 'Clear'],
    bestColors: [
      '#FFD700', // Golden Yellow
      '#FFDAB9', // Peach
      '#98FB98', // Pale Green
      '#87CEEB', // Sky Blue
      '#FFA07A', // Light Salmon
      '#F0E68C', // Khaki
      '#DDA0DD', // Plum
      '#FFFACD', // Lemon Chiffon
    ],
    colorsToAvoid: ['#000000', '#800000', '#4B0082', '#2F4F4F'],
    metals: ['Gold', 'Rose Gold'],
    neutrals: ['#F5F5DC', '#D2B48C', '#F5DEB3'],
  },
  WARM_SPRING: {
    season: 'SPRING',
    subSeason: 'Warm Spring',
    undertone: 'WARM',
    characteristics: ['Warm', 'Bright', 'Clear'],
    bestColors: [
      '#FF6347', // Tomato
      '#FF8C00', // Dark Orange
      '#FFD700', // Gold
      '#ADFF2F', // Green Yellow
      '#00CED1', // Dark Turquoise
      '#FF69B4', // Hot Pink
      '#FFA500', // Orange
      '#7FFF00', // Chartreuse
    ],
    colorsToAvoid: ['#000000', '#696969', '#800080', '#191970'],
    metals: ['Gold', 'Brass'],
    neutrals: ['#F5F5DC', '#DEB887', '#D2691E'],
  },
  CLEAR_SPRING: {
    season: 'SPRING',
    subSeason: 'Clear Spring',
    undertone: 'WARM',
    characteristics: ['Clear', 'Bright', 'Warm'],
    bestColors: [
      '#00FF00', // Lime
      '#FF1493', // Deep Pink
      '#00BFFF', // Deep Sky Blue
      '#FFD700', // Gold
      '#FF4500', // Orange Red
      '#7CFC00', // Lawn Green
      '#FF69B4', // Hot Pink
      '#40E0D0', // Turquoise
    ],
    colorsToAvoid: ['#808080', '#A9A9A9', '#696969', '#2F4F4F'],
    metals: ['Gold', 'Rose Gold'],
    neutrals: ['#FFFFF0', '#FFFACD', '#FDF5E6'],
  },

  // SUMMER - Cool undertone, soft and muted colors
  LIGHT_SUMMER: {
    season: 'SUMMER',
    subSeason: 'Light Summer',
    undertone: 'COOL',
    characteristics: ['Light', 'Cool', 'Soft'],
    bestColors: [
      '#E6E6FA', // Lavender
      '#FFC0CB', // Pink
      '#ADD8E6', // Light Blue
      '#98FB98', // Pale Green
      '#DDA0DD', // Plum
      '#B0E0E6', // Powder Blue
      '#FFB6C1', // Light Pink
      '#D8BFD8', // Thistle
    ],
    colorsToAvoid: ['#FF4500', '#FF8C00', '#8B4513', '#000000'],
    metals: ['Silver', 'White Gold', 'Platinum'],
    neutrals: ['#F5F5F5', '#DCDCDC', '#C0C0C0'],
  },
  SOFT_SUMMER: {
    season: 'SUMMER',
    subSeason: 'Soft Summer',
    undertone: 'COOL',
    characteristics: ['Soft', 'Muted', 'Cool'],
    bestColors: [
      '#708090', // Slate Gray
      '#778899', // Light Slate Gray
      '#B0C4DE', // Light Steel Blue
      '#D8BFD8', // Thistle
      '#BC8F8F', // Rosy Brown
      '#C0C0C0', // Silver
      '#A9A9A9', // Dark Gray
      '#DEB887', // Burlywood
    ],
    colorsToAvoid: ['#FF0000', '#FF4500', '#FFD700', '#000000'],
    metals: ['Silver', 'Pewter'],
    neutrals: ['#D3D3D3', '#A9A9A9', '#808080'],
  },
  COOL_SUMMER: {
    season: 'SUMMER',
    subSeason: 'Cool Summer',
    undertone: 'COOL',
    characteristics: ['Cool', 'Soft', 'Muted'],
    bestColors: [
      '#E0FFFF', // Light Cyan
      '#AFEEEE', // Pale Turquoise
      '#B0E0E6', // Powder Blue
      '#ADD8E6', // Light Blue
      '#E6E6FA', // Lavender
      '#DDA0DD', // Plum
      '#DA70D6', // Orchid
      '#DB7093', // Pale Violet Red
    ],
    colorsToAvoid: ['#FF8C00', '#FFD700', '#8B4513', '#FF4500'],
    metals: ['Silver', 'White Gold'],
    neutrals: ['#F0F0F0', '#E8E8E8', '#D3D3D3'],
  },

  // AUTUMN - Warm undertone, rich and muted colors
  SOFT_AUTUMN: {
    season: 'AUTUMN',
    subSeason: 'Soft Autumn',
    undertone: 'WARM',
    characteristics: ['Soft', 'Muted', 'Warm'],
    bestColors: [
      '#D2B48C', // Tan
      '#BC8F8F', // Rosy Brown
      '#F4A460', // Sandy Brown
      '#DEB887', // Burlywood
      '#D2691E', // Chocolate
      '#8FBC8F', // Dark Sea Green
      '#BDB76B', // Dark Khaki
      '#DAA520', // Goldenrod
    ],
    colorsToAvoid: ['#FF1493', '#00FFFF', '#FF00FF', '#000000'],
    metals: ['Gold', 'Copper', 'Bronze'],
    neutrals: ['#F5F5DC', '#D2B48C', '#8B7355'],
  },
  WARM_AUTUMN: {
    season: 'AUTUMN',
    subSeason: 'Warm Autumn',
    undertone: 'WARM',
    characteristics: ['Warm', 'Rich', 'Muted'],
    bestColors: [
      '#8B4513', // Saddle Brown
      '#A0522D', // Sienna
      '#CD853F', // Peru
      '#D2691E', // Chocolate
      '#B8860B', // Dark Goldenrod
      '#556B2F', // Dark Olive Green
      '#6B8E23', // Olive Drab
      '#FF8C00', // Dark Orange
    ],
    colorsToAvoid: ['#FF00FF', '#00FFFF', '#C0C0C0', '#000000'],
    metals: ['Gold', 'Copper', 'Bronze'],
    neutrals: ['#8B7355', '#6B4423', '#5C4033'],
  },
  DEEP_AUTUMN: {
    season: 'AUTUMN',
    subSeason: 'Deep Autumn',
    undertone: 'WARM',
    characteristics: ['Deep', 'Warm', 'Rich'],
    bestColors: [
      '#8B0000', // Dark Red
      '#800000', // Maroon
      '#A52A2A', // Brown
      '#B22222', // Firebrick
      '#2E8B57', // Sea Green
      '#006400', // Dark Green
      '#4682B4', // Steel Blue
      '#483D8B', // Dark Slate Blue
    ],
    colorsToAvoid: ['#FFC0CB', '#E6E6FA', '#F0F8FF', '#FFFAFA'],
    metals: ['Gold', 'Antique Gold', 'Bronze'],
    neutrals: ['#2F4F4F', '#3C3C3C', '#4A4A4A'],
  },

  // WINTER - Cool undertone, bold and clear colors
  CLEAR_WINTER: {
    season: 'WINTER',
    subSeason: 'Clear Winter',
    undertone: 'COOL',
    characteristics: ['Clear', 'Bright', 'Cool'],
    bestColors: [
      '#FF0000', // Red
      '#00FF00', // Lime
      '#0000FF', // Blue
      '#FFFF00', // Yellow
      '#FF00FF', // Magenta
      '#00FFFF', // Cyan
      '#FF1493', // Deep Pink
      '#7FFF00', // Chartreuse
    ],
    colorsToAvoid: ['#D2B48C', '#DEB887', '#F5DEB3', '#D2691E'],
    metals: ['Silver', 'Platinum', 'White Gold'],
    neutrals: ['#FFFFFF', '#000000', '#808080'],
  },
  COOL_WINTER: {
    season: 'WINTER',
    subSeason: 'Cool Winter',
    undertone: 'COOL',
    characteristics: ['Cool', 'Clear', 'Bright'],
    bestColors: [
      '#4169E1', // Royal Blue
      '#8A2BE2', // Blue Violet
      '#9400D3', // Dark Violet
      '#FF1493', // Deep Pink
      '#00CED1', // Dark Turquoise
      '#00FA9A', // Medium Spring Green
      '#DC143C', // Crimson
      '#4B0082', // Indigo
    ],
    colorsToAvoid: ['#FF8C00', '#FFD700', '#8B4513', '#D2691E'],
    metals: ['Silver', 'Platinum'],
    neutrals: ['#FFFFFF', '#000000', '#2F4F4F'],
  },
  DEEP_WINTER: {
    season: 'WINTER',
    subSeason: 'Deep Winter',
    undertone: 'COOL',
    characteristics: ['Deep', 'Cool', 'Clear'],
    bestColors: [
      '#000080', // Navy
      '#8B0000', // Dark Red
      '#006400', // Dark Green
      '#4B0082', // Indigo
      '#800080', // Purple
      '#191970', // Midnight Blue
      '#2F4F4F', // Dark Slate Gray
      '#DC143C', // Crimson
    ],
    colorsToAvoid: ['#FFDAB9', '#FFE4B5', '#F5DEB3', '#FAEBD7'],
    metals: ['Silver', 'Gunmetal', 'Platinum'],
    neutrals: ['#000000', '#1C1C1C', '#2F2F2F'],
  },
};

/**
 * Get palette by season and undertone
 */
export function getPaletteForAnalysis(
  undertone: Undertone,
  contrastLevel: 'LOW' | 'MEDIUM' | 'HIGH',
): ColorPalette {
  if (undertone === 'WARM') {
    if (contrastLevel === 'LOW') return COLOR_PALETTES.LIGHT_SPRING;
    if (contrastLevel === 'MEDIUM') return COLOR_PALETTES.WARM_AUTUMN;
    return COLOR_PALETTES.DEEP_AUTUMN;
  } else if (undertone === 'COOL') {
    if (contrastLevel === 'LOW') return COLOR_PALETTES.LIGHT_SUMMER;
    if (contrastLevel === 'MEDIUM') return COLOR_PALETTES.COOL_SUMMER;
    return COLOR_PALETTES.COOL_WINTER;
  } else {
    // NEUTRAL - can go either way
    if (contrastLevel === 'LOW') return COLOR_PALETTES.SOFT_SUMMER;
    if (contrastLevel === 'MEDIUM') return COLOR_PALETTES.SOFT_AUTUMN;
    return COLOR_PALETTES.CLEAR_WINTER;
  }
}

/**
 * Get all palettes for a season
 */
export function getPalettesForSeason(season: Season): ColorPalette[] {
  return Object.values(COLOR_PALETTES).filter((p) => p.season === season);
}
