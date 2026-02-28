export class FacialAnalysisResultDto {
  monkSkinTone: number;
  skinHexColor: string;
  undertone: 'WARM' | 'COOL' | 'NEUTRAL';
  faceShape: string;
  colorSeason: 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
  subSeason: string;
  recommendedColors: string[];
  colorsToAvoid: string[];
  confidence: number;
  analysisNotes?: string;
}

export class FacialProfileResponseDto {
  id: string;
  userId: string;
  monkSkinTone: number;
  skinHexColor: string;
  undertone: 'WARM' | 'COOL' | 'NEUTRAL';
  colorSeason: 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
  subSeason: string;
  faceShape: string;
  recommendedColors: string[];
  colorsToAvoid: string[];
  confidence: number;
  analyzedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
