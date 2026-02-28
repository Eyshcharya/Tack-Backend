import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReactionType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

export interface ToggleStitchReactionResult {
  message: string;
  userReaction: ReactionType | null;
  upvoteCount: number;
  downvoteCount: number;
}

export interface ToggleCommentReactionResult {
  message: string;
  userReaction: ReactionType | null;
  upvoteCount: number;
}

@Injectable()
export class ReactionsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  /**
   * Toggle a reaction on a stitch (upvote/downvote)
   * - If no existing reaction: create new, increment counter
   * - If same type: remove reaction, decrement counter
   * - If different type: switch type, adjust both counters
   */
  async toggleStitchReaction(
    userId: string,
    stitchId: string,
    type: ReactionType,
  ): Promise<ToggleStitchReactionResult> {
    // Verify stitch exists
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: stitchId },
      include: { author: { select: { id: true, username: true } } },
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    // Check for existing reaction
    const existingReaction = await this.prisma.reaction.findUnique({
      where: { userId_stitchId: { userId, stitchId } },
    });

    let message: string;
    let userReaction: ReactionType | null;
    let updatedStitch;

    if (!existingReaction) {
      // No existing reaction - create new one
      const counterField =
        type === ReactionType.UPVOTE ? 'upvoteCount' : 'downvoteCount';

      const [, stitch] = await this.prisma.$transaction([
        this.prisma.reaction.create({
          data: { userId, stitchId, type },
        }),
        this.prisma.stitch.update({
          where: { id: stitchId },
          data: { [counterField]: { increment: 1 } },
        }),
      ]);

      updatedStitch = stitch;
      userReaction = type;
      message = `${type.toLowerCase()} added`;
    } else if (existingReaction.type === type) {
      // Same type - remove reaction (toggle off)
      const counterField =
        type === ReactionType.UPVOTE ? 'upvoteCount' : 'downvoteCount';

      const [, stitch] = await this.prisma.$transaction([
        this.prisma.reaction.delete({
          where: { id: existingReaction.id },
        }),
        this.prisma.stitch.update({
          where: { id: stitchId },
          data: { [counterField]: { decrement: 1 } },
        }),
      ]);

      updatedStitch = stitch;
      userReaction = null;
      message = `${type.toLowerCase()} removed`;
    } else {
      // Different type - switch reaction
      const oldCounterField =
        existingReaction.type === ReactionType.UPVOTE
          ? 'upvoteCount'
          : 'downvoteCount';
      const newCounterField =
        type === ReactionType.UPVOTE ? 'upvoteCount' : 'downvoteCount';

      const [, stitch] = await this.prisma.$transaction([
        this.prisma.reaction.update({
          where: { id: existingReaction.id },
          data: { type },
        }),
        this.prisma.stitch.update({
          where: { id: stitchId },
          data: {
            [oldCounterField]: { decrement: 1 },
            [newCounterField]: { increment: 1 },
          },
        }),
      ]);

      updatedStitch = stitch;
      userReaction = type;
      message = `changed to ${type.toLowerCase()}`;
    }

    // Notify stitch author on new upvote (not self, not downvote)
    if (
      userReaction === ReactionType.UPVOTE &&
      stitch.authorId !== userId
    ) {
      const actor = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { username: true },
      });

      this.notificationsService
        .createNotification({
          userId: stitch.authorId,
          type: 'REACTION',
          title: 'New upvote on your stitch',
          body: `${actor?.username ?? 'Someone'} upvoted your post "${stitch.title}"`,
          data: { stitchId, actorUsername: actor?.username },
        })
        .catch(() => {});
    }

    return {
      message,
      userReaction,
      upvoteCount: updatedStitch.upvoteCount,
      downvoteCount: updatedStitch.downvoteCount,
    };
  }

  /**
   * Remove any reaction on a stitch
   */
  async removeStitchReaction(
    userId: string,
    stitchId: string,
  ): Promise<ToggleStitchReactionResult> {
    // Verify stitch exists
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: stitchId },
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    const existingReaction = await this.prisma.reaction.findUnique({
      where: { userId_stitchId: { userId, stitchId } },
    });

    if (!existingReaction) {
      return {
        message: 'no reaction to remove',
        userReaction: null,
        upvoteCount: stitch.upvoteCount,
        downvoteCount: stitch.downvoteCount,
      };
    }

    const counterField =
      existingReaction.type === ReactionType.UPVOTE
        ? 'upvoteCount'
        : 'downvoteCount';

    const [, updatedStitch] = await this.prisma.$transaction([
      this.prisma.reaction.delete({
        where: { id: existingReaction.id },
      }),
      this.prisma.stitch.update({
        where: { id: stitchId },
        data: { [counterField]: { decrement: 1 } },
      }),
    ]);

    return {
      message: 'reaction removed',
      userReaction: null,
      upvoteCount: updatedStitch.upvoteCount,
      downvoteCount: updatedStitch.downvoteCount,
    };
  }

  /**
   * Toggle upvote on a comment (comments only support upvotes)
   */
  async toggleCommentReaction(
    userId: string,
    commentId: string,
  ): Promise<ToggleCommentReactionResult> {
    // Verify comment exists
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const existingReaction = await this.prisma.reaction.findUnique({
      where: { userId_commentId: { userId, commentId } },
    });

    let message: string;
    let userReaction: ReactionType | null;
    let updatedComment;

    if (!existingReaction) {
      // Add upvote
      const [, comment] = await this.prisma.$transaction([
        this.prisma.reaction.create({
          data: { userId, commentId, type: ReactionType.UPVOTE },
        }),
        this.prisma.comment.update({
          where: { id: commentId },
          data: { upvoteCount: { increment: 1 } },
        }),
      ]);

      updatedComment = comment;
      userReaction = ReactionType.UPVOTE;
      message = 'upvote added';
    } else {
      // Remove upvote (toggle off)
      const [, comment] = await this.prisma.$transaction([
        this.prisma.reaction.delete({
          where: { id: existingReaction.id },
        }),
        this.prisma.comment.update({
          where: { id: commentId },
          data: { upvoteCount: { decrement: 1 } },
        }),
      ]);

      updatedComment = comment;
      userReaction = null;
      message = 'upvote removed';
    }

    return {
      message,
      userReaction,
      upvoteCount: updatedComment.upvoteCount,
    };
  }

  /**
   * Get user's reaction on a stitch
   */
  async getUserStitchReaction(
    userId: string,
    stitchId: string,
  ): Promise<ReactionType | null> {
    const reaction = await this.prisma.reaction.findUnique({
      where: { userId_stitchId: { userId, stitchId } },
    });

    return reaction?.type ?? null;
  }

  /**
   * Batch fetch user's reactions for multiple stitches
   * Used for efficiently loading reactions in feed views
   */
  async getUserReactionsForStitches(
    userId: string,
    stitchIds: string[],
  ): Promise<Map<string, ReactionType>> {
    if (stitchIds.length === 0) {
      return new Map();
    }

    const reactions = await this.prisma.reaction.findMany({
      where: {
        userId,
        stitchId: { in: stitchIds },
      },
      select: {
        stitchId: true,
        type: true,
      },
    });

    const reactionMap = new Map<string, ReactionType>();
    for (const reaction of reactions) {
      if (reaction.stitchId) {
        reactionMap.set(reaction.stitchId, reaction.type);
      }
    }

    return reactionMap;
  }

  /**
   * Batch fetch user's reactions for multiple comments
   */
  async getUserReactionsForComments(
    userId: string,
    commentIds: string[],
  ): Promise<Map<string, ReactionType>> {
    if (commentIds.length === 0) {
      return new Map();
    }

    const reactions = await this.prisma.reaction.findMany({
      where: {
        userId,
        commentId: { in: commentIds },
      },
      select: {
        commentId: true,
        type: true,
      },
    });

    const reactionMap = new Map<string, ReactionType>();
    for (const reaction of reactions) {
      if (reaction.commentId) {
        reactionMap.set(reaction.commentId, reaction.type);
      }
    }

    return reactionMap;
  }
}
