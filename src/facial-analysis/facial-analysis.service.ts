// src/facial-analysis/facial-analysis.service.ts
import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Logger,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';
import { AnthropicService, FacialAnalysisResult } from './anthropic.service';
import { UsersService } from '../users/users.service';

const DAILY_FACIAL_ANALYSIS_LIMIT = 3;

@Injectable()
export class FacialAnalysisService {
  private logger = new Logger(FacialAnalysisService.name);

  constructor(
    private prisma: PrismaService,
    private uploadService: UploadService,
    private anthropicService: AnthropicService,
    @Inject(forwardRef(() => UsersService))
    private usersService: UsersService,
  ) {}

  /**
   * Record user's consent for facial analysis (GDPR requirement)
   */
  async recordConsent(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { facialConsentAt: new Date() },
    });

    this.logger.log(`Consent recorded for user ${userId}`);
  }

  /**
   * Check if user has given consent
   */
  async hasConsent(userId: string): Promise<boolean> {
    const user = await this.usersService.findById(userId);
    return !!user?.facialConsentAt;
  }

  /**
   * Analyze facial features from uploaded image
   */
  async analyzeFromUpload(
    file: Express.Multer.File,
    userId: string,
  ): Promise<FacialAnalysisResult & { profileId: string }> {
    // Check consent
    const hasConsent = await this.hasConsent(userId);
    if (!hasConsent) {
      throw new ForbiddenException(
        'You must provide consent before facial analysis. Please call POST /api/facial-analysis/consent first.',
      );
    }

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    // Check daily successful analysis limit
    const todayUsage = await this.prisma.facialAnalysisDailyUsage.findUnique({
      where: {
        userId_usageDate: {
          userId,
          usageDate: startOfToday,
        },
      },
      select: { successCount: true },
    });

    if ((todayUsage?.successCount ?? 0) >= DAILY_FACIAL_ANALYSIS_LIMIT) {
      throw new ForbiddenException(
        `Daily analysis limit reached. You can upload ${DAILY_FACIAL_ANALYSIS_LIMIT} images per day for analysis.`,
      );
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid file type. Please upload a JPEG, PNG, or WebP image.',
      );
    }

    this.logger.log(`Starting facial analysis for user ${userId}`);

    // Convert buffer to base64
    const imageBase64 = file.buffer.toString('base64');
    const mediaType = file.mimetype as
      | 'image/jpeg'
      | 'image/png'
      | 'image/webp';

    // Analyze with Claude
    const analysisResult = await this.anthropicService.analyzeFacialFeatures(
      imageBase64,
      mediaType,
    );

    // Check confidence threshold
    if (analysisResult.confidence < 0.5) {
      throw new BadRequestException(
        `Analysis confidence too low (${(analysisResult.confidence * 100).toFixed(0)}%). ` +
          `Please upload a clearer photo with good lighting showing your face clearly. ` +
          `Notes: ${analysisResult.analysisNotes}`,
      );
    }

    // Save profile and increment daily usage only on success
    const [profile] = await this.prisma.$transaction([
      this.prisma.facialProfile.upsert({
        where: { userId },
        update: {
          monkSkinTone: analysisResult.monkSkinTone,
          skinHexColor: analysisResult.skinHexColor,
          undertone: analysisResult.undertone,
          colorSeason: analysisResult.colorSeason,
          subSeason: analysisResult.subSeason,
          recommendedColors: analysisResult.recommendedColors,
          colorsToAvoid: analysisResult.colorsToAvoid,
          faceShape: analysisResult.faceShape,
          confidence: analysisResult.confidence,
          analyzedAt: new Date(),
        },
        create: {
          userId,
          monkSkinTone: analysisResult.monkSkinTone,
          skinHexColor: analysisResult.skinHexColor,
          undertone: analysisResult.undertone,
          colorSeason: analysisResult.colorSeason,
          subSeason: analysisResult.subSeason,
          recommendedColors: analysisResult.recommendedColors,
          colorsToAvoid: analysisResult.colorsToAvoid,
          faceShape: analysisResult.faceShape,
          confidence: analysisResult.confidence,
        },
      }),
      this.prisma.facialAnalysisDailyUsage.upsert({
        where: {
          userId_usageDate: {
            userId,
            usageDate: startOfToday,
          },
        },
        update: {
          successCount: { increment: 1 },
        },
        create: {
          userId,
          usageDate: startOfToday,
          successCount: 1,
        },
      }),
    ]);

    this.logger.log(`Facial profile saved for user ${userId}`);

    // Optionally upload to storage for reference (private bucket)
    // Uncomment if you want to keep the image
    // await this.uploadService.uploadFacialPhoto(file, userId);

    return {
      ...analysisResult,
      profileId: profile.id,
    };
  }

  /**
   * Get user's facial profile
   */
  async getProfile(userId: string) {
    const profile = await this.prisma.facialProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException(
        'No facial profile found. Please upload a photo for analysis.',
      );
    }

    return profile;
  }

  async getDailyLimitStatus(userId: string): Promise<{
    dailyLimit: number;
    usedToday: number;
    remainingToday: number;
    resetAt: Date;
  }> {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const usage = await this.prisma.facialAnalysisDailyUsage.findUnique({
      where: {
        userId_usageDate: {
          userId,
          usageDate: startOfToday,
        },
      },
      select: { successCount: true },
    });

    const usedToday = usage?.successCount ?? 0;
    const remainingToday = Math.max(
      DAILY_FACIAL_ANALYSIS_LIMIT - usedToday,
      0,
    );
    const resetAt = new Date(startOfToday);
    resetAt.setUTCDate(resetAt.getUTCDate() + 1);

    return {
      dailyLimit: DAILY_FACIAL_ANALYSIS_LIMIT,
      usedToday,
      remainingToday,
      resetAt,
    };
  }

  /**
   * Delete user's facial data (GDPR right to erasure)
   */
  async deleteProfile(userId: string): Promise<void> {
    const profile = await this.prisma.facialProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('No facial profile found to delete.');
    }

    // Delete from database
    await this.prisma.facialProfile.delete({
      where: { userId },
    });

    // Also revoke consent
    await this.prisma.user.update({
      where: { id: userId },
      data: { facialConsentAt: null },
    });

    this.logger.log(`Facial profile deleted for user ${userId}`);
  }

  /**
   * Get styling suggestions based on user's facial profile
   */
  async getStylingSuggestions(
    userId: string,
    occasion: string,
    preferences?: string,
  ): Promise<string> {
    const profile = await this.getProfile(userId);

    // Convert profile to analysis result format
    const analysisResult: FacialAnalysisResult = {
      monkSkinTone: profile.monkSkinTone,
      skinHexColor: profile.skinHexColor,
      undertone: profile.undertone as 'WARM' | 'COOL' | 'NEUTRAL',
      undertoneConfidence: profile.confidence,
      faceShape: profile.faceShape || 'Unknown',
      colorSeason: profile.colorSeason as
        | 'SPRING'
        | 'SUMMER'
        | 'AUTUMN'
        | 'WINTER',
      subSeason: profile.subSeason || '',
      contrastLevel: 'MEDIUM', // Default
      recommendedColors: profile.recommendedColors as string[],
      colorsToAvoid: profile.colorsToAvoid as string[],
      analysisNotes: '',
      confidence: profile.confidence,
    };

    return this.anthropicService.getStylingSuggestions(
      analysisResult,
      occasion,
      preferences,
    );
  }
}
