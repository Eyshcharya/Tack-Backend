// src/reactions/reactions.controller.ts
import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ReactionsService } from './reactions.service';
import { ToggleStitchReactionDto } from './dto/toggle-reaction.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@Controller()
export class ReactionsController {
  constructor(private reactionsService: ReactionsService) {}

  /**
   * POST /api/stitches/:id/reactions
   * Toggle upvote/downvote on a stitch
   * Auth required
   */
  @Post('stitches/:id/reactions')
  @UseGuards(JwtAuthGuard)
  async toggleStitchReaction(
    @Param('id') stitchId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ToggleStitchReactionDto,
  ) {
    return this.reactionsService.toggleStitchReaction(
      user.id,
      stitchId,
      dto.type,
    );
  }

  /**
   * DELETE /api/stitches/:id/reactions
   * Remove reaction from a stitch
   * Auth required
   */
  @Delete('stitches/:id/reactions')
  @UseGuards(JwtAuthGuard)
  async removeStitchReaction(
    @Param('id') stitchId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.reactionsService.removeStitchReaction(user.id, stitchId);
  }

  /**
   * POST /api/comments/:id/reactions
   * Toggle upvote on a comment
   * Auth required
   */
  @Post('comments/:id/reactions')
  @UseGuards(JwtAuthGuard)
  async toggleCommentReaction(
    @Param('id') commentId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.reactionsService.toggleCommentReaction(user.id, commentId);
  }
}
