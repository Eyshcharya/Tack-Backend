// src/facial-analysis/facial-analysis.controller.ts
import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FacialAnalysisService } from './facial-analysis.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { GetStylingSuggestionDto } from './dto';

// 10MB max for facial photos (need good quality)
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const FILE_TYPE_REGEX = /^image\/(jpeg|png|webp)$/;

@Controller('facial-analysis')
@UseGuards(JwtAuthGuard)
export class FacialAnalysisController {
  constructor(private facialAnalysisService: FacialAnalysisService) {}

  /**
   * POST /api/facial-analysis/consent
   * Record user's consent for facial analysis (required by GDPR)
   */
  @Post('consent')
  @HttpCode(HttpStatus.OK)
  async giveConsent(@CurrentUser() user: CurrentUserPayload) {
    await this.facialAnalysisService.recordConsent(user.id);

    return {
      message:
        'Consent recorded successfully. You can now use facial analysis.',
      consentedAt: new Date().toISOString(),
    };
  }

  /**
   * GET /api/facial-analysis/consent
   * Check if user has given consent
   */
  @Get('consent')
  async checkConsent(@CurrentUser() user: CurrentUserPayload) {
    const hasConsent = await this.facialAnalysisService.hasConsent(user.id);

    return {
      hasConsent,
      message: hasConsent
        ? 'You have consented to facial analysis.'
        : 'You have not yet consented to facial analysis.',
    };
  }

  /**
   * GET /api/facial-analysis/limits
   * Get user's remaining daily facial analysis limit
   */
  @Get('limits')
  async getRemainingLimits(@CurrentUser() user: CurrentUserPayload) {
    const limits = await this.facialAnalysisService.getDailyLimitStatus(user.id);

    return {
      data: {
        dailyLimit: limits.dailyLimit,
        usedToday: limits.usedToday,
        remainingToday: limits.remainingToday,
        resetAt: limits.resetAt.toISOString(),
      },
    };
  }

  /**
   * POST /api/facial-analysis/analyze
   * Upload a facial photo and get color analysis
   */
  @Post('analyze')
  @UseInterceptors(FileInterceptor('file'))
  async analyzePhoto(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_FILE_SIZE }),
          new FileTypeValidator({ fileType: FILE_TYPE_REGEX }),
        ],
      }),
    )
    file: Express.Multer.File,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const result = await this.facialAnalysisService.analyzeFromUpload(
      file,
      user.id,
    );

    return {
      message: 'Facial analysis complete!',
      data: {
        profileId: result.profileId,
        monkSkinTone: result.monkSkinTone,
        skinHexColor: result.skinHexColor,
        undertone: result.undertone,
        faceShape: result.faceShape,
        colorSeason: result.colorSeason,
        subSeason: result.subSeason,
        recommendedColors: result.recommendedColors,
        colorsToAvoid: result.colorsToAvoid,
        confidence: Math.round(result.confidence * 100),
        analysisNotes: result.analysisNotes,
      },
    };
  }

  /**
   * GET /api/facial-analysis/profile
   * Get user's saved facial profile
   */
  @Get('profile')
  async getProfile(@CurrentUser() user: CurrentUserPayload) {
    const profile = await this.facialAnalysisService.getProfile(user.id);

    return {
      data: {
        id: profile.id,
        monkSkinTone: profile.monkSkinTone,
        skinHexColor: profile.skinHexColor,
        undertone: profile.undertone,
        faceShape: profile.faceShape,
        colorSeason: profile.colorSeason,
        subSeason: profile.subSeason,
        recommendedColors: profile.recommendedColors,
        colorsToAvoid: profile.colorsToAvoid,
        confidence: Math.round(profile.confidence * 100),
        analyzedAt: profile.analyzedAt,
      },
    };
  }

  /**
   * DELETE /api/facial-analysis/profile
   * Delete user's facial data (GDPR right to erasure)
   */
  @Delete('profile')
  @HttpCode(HttpStatus.OK)
  async deleteProfile(@CurrentUser() user: CurrentUserPayload) {
    await this.facialAnalysisService.deleteProfile(user.id);

    return {
      message: 'Your facial analysis data has been permanently deleted.',
    };
  }

  /**
   * POST /api/facial-analysis/styling
   * Get AI styling suggestions based on facial profile
   */
  @Post('styling')
  async getStylingSuggestions(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: GetStylingSuggestionDto,
  ) {
    const suggestions = await this.facialAnalysisService.getStylingSuggestions(
      user.id,
      dto.occasion,
      dto.preferences,
    );

    return {
      occasion: dto.occasion,
      suggestions,
    };
  }
}
