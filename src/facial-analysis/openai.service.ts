import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { MONK_SKIN_TONES } from './constants/monk-skin-tones';
import { FacialAnalysisResult } from './anthropic.service';

@Injectable()
export class OpenAIService {
  private client: OpenAI;
  private logger = new Logger(OpenAIService.name);
  private model = 'gpt-4o';

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');

    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is required');
    }

    this.client = new OpenAI({
      apiKey,
    });

    this.logger.log('OpenAI client initialized');
  }

  async analyzeFacialFeatures(
    imageBase64: string,
    mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
  ): Promise<FacialAnalysisResult> {
    this.logger.log('Starting facial analysis with OpenAI Vision');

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
  "recommendedColors": ["<hex1>", "<hex2>", ...],
  "colorsToAvoid": ["<hex1>", "<hex2>", ...],
  "analysisNotes": "<brief explanation of analysis>",
  "confidence": <overall confidence 0.0-1.0>
}

Important guidelines:
- Be inclusive and respectful of all skin tones
- Focus on color harmony, not beauty standards
- Provide practical, wearable color recommendations
- If the image is unclear or not a face, set confidence to 0 and explain in analysisNotes`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        max_tokens: 1500,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Please analyze this facial photo and provide the color analysis in the specified JSON format. Focus on the skin tone, undertone, face shape, and seasonal color recommendations.',
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mediaType};base64,${imageBase64}`,
                },
              },
            ],
          },
        ],
      });

      const textContent = response.choices[0]?.message?.content;
      if (!textContent) {
        throw new Error('No text response from OpenAI');
      }

      const jsonText = this.extractJSON(textContent);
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
      const response = await this.client.chat.completions.create({
        model: this.model,
        max_tokens: 1500,
        messages: [
          {
            role: 'system',
            content:
              'You are a professional personal stylist providing inclusive, practical fashion advice based on color analysis. Focus on what flatters the individual, not trends or standards.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const textContent = response.choices[0]?.message?.content;
      if (!textContent) {
        throw new Error('No text response from OpenAI');
      }

      return textContent;
    } catch (error) {
      this.logger.error(`Styling suggestions failed: ${error.message}`);
      throw error;
    }
  }

  async chat(
    systemPrompt: string,
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  ): Promise<string> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        max_tokens: 1500,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        ],
      });

      const textContent = response.choices[0]?.message?.content;
      if (!textContent) {
        throw new Error('No text response from OpenAI');
      }

      return textContent;
    } catch (error) {
      this.logger.error(`Chat request failed: ${error.message}`);
      throw error;
    }
  }

  private extractJSON(text: string): string {
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      return jsonMatch[1].trim();
    }

    const jsonObjectMatch = text.match(/\{[\s\S]*\}/);
    if (jsonObjectMatch) {
      return jsonObjectMatch[0];
    }

    return text;
  }
}
