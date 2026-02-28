// src/facial-analysis/anthropic.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { MONK_SKIN_TONES } from './constants/monk-skin-tones';

// Result interface from Claude analysis
export interface FacialAnalysisResult {
  monkSkinTone: number;
  skinHexColor: string;
  undertone: 'WARM' | 'COOL' | 'NEUTRAL';
  undertoneConfidence: number;
  faceShape: string;
  colorSeason: 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER';
  subSeason: string;
  contrastLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  recommendedColors: string[];
  colorsToAvoid: string[];
  analysisNotes: string;
  confidence: number;
}

@Injectable()
export class AnthropicService {
  private client: Anthropic;
  private logger = new Logger(AnthropicService.name);
  private model = 'claude-sonnet-4-20250514'; // Using Claude Sonnet 4

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('ANTHROPIC_API_KEY');

    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is required');
    }

    this.client = new Anthropic({
      apiKey,
    });

    this.logger.log('Anthropic client initialized');
  }

  /**
   * Analyze facial features from an image
   */
  async analyzeFacialFeatures(
    imageBase64: string,
    mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
  ): Promise<FacialAnalysisResult> {
    this.logger.log('Starting facial analysis with Claude Vision');

    // Build the Monk Skin Tone reference for the prompt
    const monkReference = MONK_SKIN_TONES.map(
      (t) => `MST-${t.level}: ${t.hexColor} (${t.description})`,
    ).join('\n');

    const systemPrompt = `You are an expert color analyst and personal stylist AI. Your task is to analyze facial photos to determine:

1. **Skin Tone** - Using the Monk Skin Tone Scale (1-10):
${monkReference}

2. **Undertone** - Determine if the skin has WARM (yellow/golden/peachy), COOL (pink/blue/red), or NEUTRAL undertones

3. **Face Shape** - Identify as: Oval, Round, Square, Heart, Oblong, Diamond, or Rectangle

4. **Seasonal Color Analysis** - Based on undertone and contrast:
   - SPRING: Warm undertone, low-medium contrast (Light Spring, Warm Spring, Clear Spring)
   - SUMMER: Cool undertone, low-medium contrast (Light Summer, Soft Summer, Cool Summer)
   - AUTUMN: Warm undertone, medium-high contrast (Soft Autumn, Warm Autumn, Deep Autumn)
   - WINTER: Cool undertone, high contrast (Clear Winter, Cool Winter, Deep Winter)

5. **Contrast Level** - Based on difference between hair, skin, and eye colors:
   - LOW: Similar lightness levels
   - MEDIUM: Moderate difference
   - HIGH: Stark difference (e.g., dark hair, light skin)

You must respond with ONLY valid JSON matching this exact structure:
{
  "monkSkinTone": <number 1-10>,
  "skinHexColor": "<hex color like #RRGGBB>",
  "undertone": "<WARM|COOL|NEUTRAL>",
  "undertoneConfidence": <number 0.0-1.0>,
  "faceShape": "<shape>",
  "colorSeason": "<SPRING|SUMMER|AUTUMN|WINTER>",
  "subSeason": "<sub-season name>",
  "contrastLevel": "<LOW|MEDIUM|HIGH>",
  "recommendedColors": ["<hex1>", "<hex2>", ...], // 8-10 colors
  "colorsToAvoid": ["<hex1>", "<hex2>", ...], // 4-6 colors
  "analysisNotes": "<brief explanation of analysis>",
  "confidence": <overall confidence 0.0-1.0>
}

Important guidelines:
- Be inclusive and respectful of all skin tones
- Focus on color harmony, not beauty standards
- Provide practical, wearable color recommendations
- If the image is unclear or not a face, set confidence to 0 and explain in analysisNotes`;

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 1500,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mediaType,
                  data: imageBase64,
                },
              },
              {
                type: 'text',
                text: 'Please analyze this facial photo and provide the color analysis in the specified JSON format. Focus on the skin tone, undertone, face shape, and seasonal color recommendations.',
              },
            ],
          },
        ],
        system: systemPrompt,
      });

      // Extract the text response
      const textContent = response.content.find((c) => c.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      // Parse the JSON response
      const jsonText = this.extractJSON(textContent.text);
      const result: FacialAnalysisResult = JSON.parse(jsonText);

      this.logger.log(
        `Facial analysis complete. Monk Tone: ${result.monkSkinTone}, Season: ${result.colorSeason}`,
      );

      return result;
    } catch (error) {
      this.logger.error(`Facial analysis failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get styling advice based on facial analysis and occasion
   */
  async getStylingSuggestions(
    analysis: FacialAnalysisResult,
    occasion: string,
    preferences?: string,
  ): Promise<string> {
    const prompt = `Based on this color analysis:
- Skin Tone: Monk Scale ${analysis.monkSkinTone} (${analysis.skinHexColor})
- Undertone: ${analysis.undertone}
- Color Season: ${analysis.colorSeason} (${analysis.subSeason})
- Face Shape: ${analysis.faceShape}
- Recommended Colors: ${analysis.recommendedColors.join(', ')}
- Colors to Avoid: ${analysis.colorsToAvoid.join(', ')}

The user wants styling advice for: ${occasion}
${preferences ? `User preferences: ${preferences}` : ''}

Please provide:
1. Outfit color combinations (3 options)
2. Makeup suggestions (if applicable)
3. Accessory colors (jewelry, bags, shoes)
4. What to avoid for this occasion

Be specific, practical, and inclusive.`;

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 1500,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        system:
          'You are a professional personal stylist providing inclusive, practical fashion advice based on color analysis. Focus on what flatters the individual, not trends or standards.',
      });

      const textContent = response.content.find((c) => c.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      return textContent.text;
    } catch (error) {
      this.logger.error(`Styling suggestions failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Multi-turn chat with Claude (for AI stylist conversations)
   */
  async chat(
    systemPrompt: string,
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  ): Promise<string> {
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 1500,
        system: systemPrompt,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const textContent = response.content.find((c) => c.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      return textContent.text;
    } catch (error) {
      this.logger.error(`Chat request failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Extract JSON from Claude's response (handles markdown code blocks)
   */
  private extractJSON(text: string): string {
    // Try to extract JSON from markdown code block
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      return jsonMatch[1].trim();
    }

    // Try to find raw JSON object
    const jsonObjectMatch = text.match(/\{[\s\S]*\}/);
    if (jsonObjectMatch) {
      return jsonObjectMatch[0];
    }

    // Return as-is and let JSON.parse handle errors
    return text;
  }
}
