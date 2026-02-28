import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { QueryCommentsDto, SortOrder } from './dto/query-comments.dto';
import { Comment, Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

const authorSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
};

@Injectable()
export class CommentsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  /**
   * Create a new comment on a stitch
   */
  async create(
    userId: string,
    stitchId: string,
    dto: CreateCommentDto,
  ): Promise<Comment> {
    // Verify stitch exists
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: stitchId },
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    // If this is a reply, verify parent comment exists and belongs to same stitch
    if (dto.parentId) {
      const parentComment = await this.prisma.comment.findUnique({
        where: { id: dto.parentId },
      });

      if (!parentComment) {
        throw new NotFoundException('Parent comment not found');
      }

      if (parentComment.stitchId !== stitchId) {
        throw new BadRequestException(
          'Parent comment does not belong to this stitch',
        );
      }
    }

    // Create comment and increment stitch counter atomically
    const [comment] = await this.prisma.$transaction([
      this.prisma.comment.create({
        data: {
          content: dto.content,
          authorId: userId,
          stitchId,
          parentId: dto.parentId || null,
        },
        include: {
          author: { select: authorSelect },
        },
      }),
      this.prisma.stitch.update({
        where: { id: stitchId },
        data: { commentCount: { increment: 1 } },
      }),
    ]);

    // Fetch actor username for notification
    const actorUsername =
      (comment as any).author?.username ??
      (
        await this.prisma.user.findUnique({
          where: { id: userId },
          select: { username: true },
        })
      )?.username;

    // Notify stitch author about new comment (skip self-comments)
    if (stitch.authorId !== userId) {
      this.notificationsService
        .createNotification({
          userId: stitch.authorId,
          type: 'COMMENT',
          title: 'New comment on your stitch',
          body: `${actorUsername ?? 'Someone'} commented on your post "${stitch.title}"`,
          data: { stitchId, commentId: comment.id, actorUsername },
        })
        .catch(() => {});
    }

    // Notify parent comment author about reply (skip self-replies)
    if (dto.parentId) {
      const parentComment = await this.prisma.comment.findUnique({
        where: { id: dto.parentId },
        select: { authorId: true },
      });

      if (parentComment && parentComment.authorId !== userId) {
        this.notificationsService
          .createNotification({
            userId: parentComment.authorId,
            type: 'COMMENT',
            title: 'New reply to your comment',
            body: `${actorUsername ?? 'Someone'} replied to your comment`,
            data: {
              stitchId,
              commentId: comment.id,
              parentCommentId: dto.parentId,
              actorUsername,
            },
          })
          .catch(() => {});
      }
    }

    return comment;
  }

  /**
   * Get all comments for a stitch with pagination
   * Returns top-level comments with nested replies
   */
  async findByStitchId(
    stitchId: string,
    query: QueryCommentsDto,
    currentUserId?: string,
  ): Promise<PaginatedResponse<Comment>> {
    const { page = 1, limit = 20, sortOrder = SortOrder.DESC } = query;

    // Verify stitch exists
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: stitchId },
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    const skip = (page - 1) * limit;
    const orderBy: Prisma.CommentOrderByWithRelationInput = {
      createdAt: sortOrder,
    };

    // Get top-level comments only (no parent)
    const where: Prisma.CommentWhereInput = {
      stitchId,
      parentId: null,
    };

    const [total, data] = await Promise.all([
      this.prisma.comment.count({ where }),
      this.prisma.comment.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          author: { select: authorSelect },
          replies: {
            orderBy: { createdAt: 'asc' },
            include: {
              author: { select: authorSelect },
              replies: {
                orderBy: { createdAt: 'asc' },
                include: {
                  author: { select: authorSelect },
                },
              },
            },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      totalPages,
    };
  }

  /**
   * Get a single comment by ID
   */
  async findOne(id: string): Promise<Comment> {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
      include: {
        author: { select: authorSelect },
        replies: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: { select: authorSelect },
          },
        },
      },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    return comment;
  }

  /**
   * Update a comment (author only)
   */
  async update(
    id: string,
    userId: string,
    dto: UpdateCommentDto,
  ): Promise<Comment> {
    const comment = await this.findOne(id);

    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only update your own comments');
    }

    return this.prisma.comment.update({
      where: { id },
      data: { content: dto.content },
      include: {
        author: { select: authorSelect },
      },
    });
  }

  /**
   * Delete a comment and all its replies
   * Allowed for: comment author OR stitch author
   * Decrements the stitch's commentCount accordingly
   */
  async remove(id: string, userId: string): Promise<void> {
    const comment = await this.findOne(id);

    // Fetch the stitch to check ownership
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: comment.stitchId },
      select: { authorId: true },
    });

    // Allow deletion if user is comment author OR stitch author
    const isCommentAuthor = comment.authorId === userId;
    const isStitchAuthor = stitch?.authorId === userId;

    if (!isCommentAuthor && !isStitchAuthor) {
      throw new ForbiddenException(
        'You can only delete your own comments or comments on your stitches',
      );
    }

    // Count this comment plus all nested replies for accurate counter decrement
    const totalToDelete = await this.countCommentWithReplies(id);

    // Delete comment (cascades to replies) and decrement counter atomically
    await this.prisma.$transaction([
      this.prisma.comment.delete({ where: { id } }),
      this.prisma.stitch.update({
        where: { id: comment.stitchId },
        data: { commentCount: { decrement: totalToDelete } },
      }),
    ]);
  }

  /**
   * Count a comment and all its nested replies recursively
   */
  private async countCommentWithReplies(commentId: string): Promise<number> {
    const result = await this.prisma.$queryRaw<[{ count: bigint }]>`
      WITH RECURSIVE comment_tree AS (
        SELECT id FROM comments WHERE id = ${commentId}
        UNION ALL
        SELECT c.id FROM comments c
        INNER JOIN comment_tree ct ON c."parent_id" = ct.id
      )
      SELECT COUNT(*) as count FROM comment_tree
    `;

    return Number(result[0].count);
  }
}
