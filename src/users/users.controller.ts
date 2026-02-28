// src/users/users.controller.ts
import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  NotFoundException,
  UseInterceptors,
  UploadedFiles,
  Inject,
  Logger,
  forwardRef,
  Param,
  Query,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UploadService } from '../upload/upload.service';
import { ImageValidationPipe } from '../upload/pipes/file-validation.pipe';
import { FacialAnalysisService } from '../facial-analysis/facial-analysis.service';
import { QueryUserStitchesDto } from './dto/query-user-stitches.dto';

@Controller('users')
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private usersService: UsersService,
    private uploadService: UploadService,
    @Inject(forwardRef(() => FacialAnalysisService))
    private facialAnalysisService: FacialAnalysisService,
  ) {}

  /**
   * GET /api/users/me
   * Get current authenticated user's full profile
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyProfile(@CurrentUser() user: CurrentUserPayload) {
    const profile = await this.usersService.getProfile(user.id);

    if (!profile) {
      throw new NotFoundException('User not found');
    }

    return profile;
  }

  /**
   * GET /api/users/:username
   * Get public profile by username
   */
  @Get(':username')
  async getPublicProfile(@Param('username') username: string) {
    return this.usersService.getPublicProfile(username);
  }

  /**
   * GET /api/users/:username/stitches
   * Get public stitches by username
   */
  @Get(':username/stitches')
  async getUserStitches(
    @Param('username') username: string,
    @Query() query: QueryUserStitchesDto,
  ) {
    return this.usersService.getPublicStitchesByUsername(username, query);
  }

  /**
   * PATCH /api/users/me
   * Update current user's profile
   * Accepts multipart/form-data with optional avatar and faceImage files
   */
  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'avatar', maxCount: 1 },
      { name: 'faceImage', maxCount: 1 },
    ]),
  )
  async updateMyProfile(
    @CurrentUser() user: CurrentUserPayload,
    @Body() updateProfileDto: UpdateProfileDto,
    @UploadedFiles()
    files: {
      avatar?: Express.Multer.File[];
      faceImage?: Express.Multer.File[];
    },
  ) {
    // If avatar file is provided, upload it and get URL
    let avatarUrl: string | undefined = undefined;
    const avatarFile = files?.avatar?.[0];
    if (avatarFile) {
      new ImageValidationPipe().transform(avatarFile);
      const uploadResult = await this.uploadService.uploadAvatar(
        avatarFile,
        user.id,
      );
      avatarUrl = uploadResult.url;
    }

    // Handle face image: either upload new file or use existing URL
    let faceImageUrl: string | undefined = undefined;
    const faceImageFile = files?.faceImage?.[0];
    if (faceImageFile) {
      new ImageValidationPipe().transform(faceImageFile);
      const uploadResult = await this.uploadService.uploadFaceImage(
        faceImageFile,
        user.id,
      );
      faceImageUrl = uploadResult.url;
    } else if (updateProfileDto.existingFaceImageUrl) {
      faceImageUrl = updateProfileDto.existingFaceImageUrl;
    }

    // Record facial analysis consent if provided
    if (updateProfileDto.facialConsent === true) {
      await this.facialAnalysisService.recordConsent(user.id);
      this.logger.log(`Facial analysis consent recorded for user ${user.id}`);
    }

    // Remove non-DB fields from DTO before passing to updateProfile
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { existingFaceImageUrl, facialConsent, ...profileData } = updateProfileDto;

    // Update profile with DTO data + uploaded URLs
    const updatedUser = await this.usersService.updateProfile(user.id, {
      ...profileData,
      ...(avatarUrl && { avatarUrl }),
      ...(faceImageUrl && { faceImageUrl }),
    });

    // Auto-trigger facial analysis if a new face image was uploaded
    let facialAnalysis: unknown = null;
    if (faceImageFile) {
      try {
        const hasConsent =
          await this.facialAnalysisService.hasConsent(user.id);
        if (hasConsent) {
          const result =
            await this.facialAnalysisService.analyzeFromUpload(
              faceImageFile,
              user.id,
            );
          facialAnalysis = result;
          this.logger.log(
            `Auto facial analysis completed for user ${user.id}`,
          );
        } else {
          this.logger.log(
            `Skipping auto facial analysis for user ${user.id}: no consent`,
          );
        }
      } catch (error) {
        this.logger.warn(
          `Auto facial analysis failed for user ${user.id}: ${error.message}`,
        );
      }
    }

    // Remove password hash from response
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...safeUser } = updatedUser;

    const response: { message: string; user: typeof safeUser; facialAnalysis?: unknown } = {
      message: 'Profile updated successfully',
      user: safeUser,
    };
    if (facialAnalysis) {
      response.facialAnalysis = facialAnalysis;
    }
    return response;
  }
}
