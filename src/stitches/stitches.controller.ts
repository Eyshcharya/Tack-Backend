// src/stitches/stitches.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { StitchesService } from './stitches.service';
import { CreateStitchDto } from './dto/create-stitch.dto';
import { UpdateStitchDto } from './dto/update-stitch.dto';
import { QueryStitchesDto } from './dto/query-stitches.dto';
import { SearchStitchesDto } from './dto/search-stitches.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { UploadService } from '../upload/upload.service';
import { ImagesValidationPipe } from '../upload/pipes/file-validation.pipe';
import { MAX_STITCH_IMAGES } from './constants/stitch.constants';

@Controller('stitches')
export class StitchesController {
  constructor(
    private stitchesService: StitchesService,
    private uploadService: UploadService,
  ) {}

  /**
   * POST /api/stitches/upload-images
   * Upload images for a stitch (up to 4 images)
   * Auth required
   */
  @Post('upload-images')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FilesInterceptor('images', MAX_STITCH_IMAGES))
  async uploadImages(
    @CurrentUser() user: CurrentUserPayload,
    @UploadedFiles(new ImagesValidationPipe())
    images: Express.Multer.File[],
  ) {
    const uploadResults = await this.uploadService.uploadStitchImages(
      images,
      user.id,
    );

    return {
      message: 'Images uploaded successfully',
      urls: uploadResults.map((result) => result.url),
    };
  }

  /**
   * POST /api/stitches
   * Create a new stitch with optional image uploads
   * Auth required
   * Accepts multipart/form-data with:
   *   - imageUrls: JSON string array of existing image URLs
   *   - images: new image files (blobs) to upload
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FilesInterceptor('images', MAX_STITCH_IMAGES))
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() createStitchDto: CreateStitchDto,
    @UploadedFiles(new ImagesValidationPipe()) images?: Express.Multer.File[],
  ) {
    console.log(createStitchDto);
    
    // Start with existing imageUrls from DTO (if any)
    const imageUrls: string[] = [...(createStitchDto.imageUrls || [])];

    // Upload new images if provided and append to imageUrls
    if (images && images.length > 0) {
      const uploadResults = await this.uploadService.uploadStitchImages(
        images,
        user.id,
      );
      imageUrls.push(...uploadResults.map((r) => r.url));
    }

    const stitch = await this.stitchesService.create(
      user.id,
      createStitchDto,
      imageUrls,
    );

    return {
      message: 'Stitch created successfully',
      stitch,
    };
  }

  /**
   * GET /api/stitches
   * Get all stitches with pagination and filters
   * Auth required
   */
  @Get()
  @UseGuards(JwtAuthGuard)
  async findAll(
    @Query() query: QueryStitchesDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.stitchesService.findAll(query, user.id);
  }

  /**
   * GET /api/stitches/popular
   * Get top 5 most popular stitches by net reaction score
   * Public (no auth required)
   */
  @Get('popular')
  async findPopular() {
    const stitches = await this.stitchesService.findPopular();
    return { stitches };
  }

  /**
   * GET /api/stitches/popular/all
   * Get all popular stitches with pagination (sorted by upvoteCount DESC)
   * Auth required
   */
  @Get('popular/all')
  @UseGuards(JwtAuthGuard)
  async findAllPopular(
    @CurrentUser() user: CurrentUserPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.stitchesService.findAllPopular(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      user.id,
    );
  }

  /**
   * GET /api/stitches/recent
   * Get recent stitches with pagination (sorted by createdAt DESC)
   * Auth required
   */
  @Get('recent')
  @UseGuards(JwtAuthGuard)
  async findRecent(
    @CurrentUser() user: CurrentUserPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.stitchesService.findRecent(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      user.id,
    );
  }

  /**
   * GET /api/stitches/drafts
   * Get current user's draft stitches with pagination
   * Auth required
   */
  @Get('drafts')
  @UseGuards(JwtAuthGuard)
  async findDrafts(
    @CurrentUser() user: CurrentUserPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.stitchesService.findDrafts(
      user.id,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  /**
   * GET /api/stitches/search
   * Advanced search for stitches with multiple filters
   * Auth required
   */
  @Get('search')
  @UseGuards(JwtAuthGuard)
  async search(
    @Query() searchDto: SearchStitchesDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.stitchesService.search(searchDto, user.id);
  }

  /**
   * GET /api/stitches/:id
   * Get a single stitch by ID
   * Public (no auth required, but respects draft privacy)
   */
  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user?: CurrentUserPayload,
  ) {
    const stitch = await this.stitchesService.findOne(id, user?.id);

    return {
      stitch,
    };
  }

  /**
   * PATCH /api/stitches/:id
   * Update a stitch with optional new image uploads
   * Auth required - only author can update
   * Accepts multipart/form-data with:
   *   - imageUrls: JSON string array of existing image URLs to keep
   *   - images: new image files (blobs) to upload
   * Note: The final imageUrls will be the combination of both
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FilesInterceptor('images', MAX_STITCH_IMAGES))
  async update(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() updateStitchDto: UpdateStitchDto,
    @UploadedFiles(new ImagesValidationPipe()) images?: Express.Multer.File[],
  ) {
    // Determine new image URLs
    let newImageUrls: string[] | undefined;

    // If imageUrls provided in DTO or new images uploaded, combine them
    const hasExistingUrls =
      updateStitchDto.imageUrls !== undefined &&
      updateStitchDto.imageUrls.length >= 0;
    const hasNewImages = images && images.length > 0;

    if (hasExistingUrls || hasNewImages) {
      newImageUrls = [...(updateStitchDto.imageUrls || [])];

      if (hasNewImages) {
        const uploadResults = await this.uploadService.uploadStitchImages(
          images,
          user.id,
        );
        newImageUrls.push(...uploadResults.map((r) => r.url));
      }
    }

    const stitch = await this.stitchesService.update(
      id,
      user.id,
      updateStitchDto,
      newImageUrls,
    );

    return {
      message: 'Stitch updated successfully',
      stitch,
    };
  }

  /**
   * DELETE /api/stitches/:id
   * Delete a stitch
   * Auth required - only author can delete
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    await this.stitchesService.remove(id, user.id);

    return {
      message: 'Stitch deleted successfully',
    };
  }
}
