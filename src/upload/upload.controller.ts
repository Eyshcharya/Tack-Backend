// src/upload/upload.controller.ts
import {
  Controller,
  Post,
  Delete,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { UploadService, UploadResult } from './upload.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';

// 5MB max file size
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Allowed file types regex
const FILE_TYPE_REGEX = /^image\/(jpeg|png|gif|webp)$/;

@Controller('upload')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private uploadService: UploadService) {}

  /**
   * POST /api/upload/avatar
   * Upload user profile picture
   */
  @Post('avatar')
  @UseInterceptors(FileInterceptor('file'))
  async uploadAvatar(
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
  ): Promise<{ message: string; data: UploadResult }> {
    const result = await this.uploadService.uploadAvatar(file, user.id);

    return {
      message: 'Avatar uploaded successfully',
      data: result,
    };
  }

  /**
   * POST /api/upload/stitch
   * Upload single stitch image
   */
  @Post('stitch')
  @UseInterceptors(FileInterceptor('file'))
  async uploadStitchImage(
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
  ): Promise<{ message: string; data: UploadResult }> {
    const result = await this.uploadService.uploadStitchImage(file, user.id);

    return {
      message: 'Image uploaded successfully',
      data: result,
    };
  }

  /**
   * POST /api/upload/stitches
   * Upload multiple stitch images (max 4)
   */
  @Post('stitches')
  @UseInterceptors(FilesInterceptor('files', 4)) // Max 4 files
  async uploadStitchImages(
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<{ message: string; data: UploadResult[] }> {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }

    // Validate each file
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        throw new BadRequestException(
          `File ${file.originalname} exceeds maximum size of 5MB`,
        );
      }
      if (!FILE_TYPE_REGEX.test(file.mimetype)) {
        throw new BadRequestException(
          `File ${file.originalname} has invalid type. Allowed: jpeg, png, gif, webp`,
        );
      }
    }

    const results = await this.uploadService.uploadStitchImages(files, user.id);

    return {
      message: `${results.length} image(s) uploaded successfully`,
      data: results,
    };
  }

  /**
   * POST /api/upload/facial
   * Upload facial photo for AI analysis (private bucket)
   */
  @Post('facial')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFacialPhoto(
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
  ): Promise<{ message: string; data: UploadResult }> {
    const result = await this.uploadService.uploadFacialPhoto(file, user.id);

    return {
      message: 'Facial photo uploaded successfully',
      data: result,
    };
  }

  /**
   * DELETE /api/upload/avatar/:fileName
   * Delete user avatar
   */
  @Delete('avatar/:fileName')
  async deleteAvatar(
    @Param('fileName') fileName: string,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<{ message: string }> {
    await this.uploadService.deleteAvatar(user.id, fileName);

    return {
      message: 'Avatar deleted successfully',
    };
  }

  /**
   * DELETE /api/upload/stitch/:fileName
   * Delete stitch image
   */
  @Delete('stitch/:fileName')
  async deleteStitchImage(
    @Param('fileName') fileName: string,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<{ message: string }> {
    await this.uploadService.deleteStitchImage(user.id, fileName);

    return {
      message: 'Image deleted successfully',
    };
  }
}
