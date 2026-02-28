// src/comments/comments.controller.ts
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
} from '@nestjs/common';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { QueryCommentsDto } from './dto/query-comments.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@Controller('stitches/:stitchId/comments')
export class CommentsController {
  constructor(private commentsService: CommentsService) {}

  /**
   * POST /api/stitches/:stitchId/comments
   * Create a new comment or reply on a stitch
   * Auth required
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  async create(
    @Param('stitchId') stitchId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() createCommentDto: CreateCommentDto,
  ) {
    const comment = await this.commentsService.create(
      user.id,
      stitchId,
      createCommentDto,
    );

    return {
      message: 'Comment created successfully',
      comment,
    };
  }

  /**
   * GET /api/stitches/:stitchId/comments
   * Get all comments for a stitch with pagination
   * Public (no auth required)
   */
  @Get()
  async findAll(
    @Param('stitchId') stitchId: string,
    @Query() query: QueryCommentsDto,
    @CurrentUser() user?: CurrentUserPayload,
  ) {
    return this.commentsService.findByStitchId(stitchId, query, user?.id);
  }

  /**
   * PATCH /api/stitches/:stitchId/comments/:id
   * Update a comment
   * Auth required - only author can update
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async update(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() updateCommentDto: UpdateCommentDto,
  ) {
    const comment = await this.commentsService.update(
      id,
      user.id,
      updateCommentDto,
    );

    return {
      message: 'Comment updated successfully',
      comment,
    };
  }

  /**
   * DELETE /api/stitches/:stitchId/comments/:id
   * Delete a comment
   * Auth required - only author can delete
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    await this.commentsService.remove(id, user.id);

    return {
      message: 'Comment deleted successfully',
    };
  }
}
