import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DateRangeQueryDto } from './dto/date-range-query.dto';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  private resolveDateRange(dto: DateRangeQueryDto): { start: Date; end: Date } {
    const end = dto.endDate ? new Date(dto.endDate) : new Date();
    const start = dto.startDate
      ? new Date(dto.startDate)
      : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { start, end };
  }

  async getOverview(dto: DateRangeQueryDto) {
    const { start, end } = this.resolveDateRange(dto);
    const rangeFilter = { gte: start, lte: end };

    const [
      totalUsers,
      newUsers,
      totalStitches,
      newStitches,
      totalComments,
      newComments,
      totalReactions,
      newReactions,
      bannedUsers,
      bannedStitches,
      activeUsersResult,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: rangeFilter } }),
      this.prisma.stitch.count(),
      this.prisma.stitch.count({ where: { createdAt: rangeFilter } }),
      this.prisma.comment.count(),
      this.prisma.comment.count({ where: { createdAt: rangeFilter } }),
      this.prisma.reaction.count(),
      this.prisma.reaction.count({ where: { createdAt: rangeFilter } }),
      this.prisma.user.count({ where: { isBanned: true } }),
      this.prisma.stitch.count({ where: { isBanned: true } }),
      this.prisma.$queryRaw<[{ count: bigint }]>`
        SELECT COUNT(DISTINCT user_id)::bigint AS "count" FROM (
          SELECT "author_id" AS user_id FROM "stitches" WHERE "created_at" >= ${start} AND "created_at" <= ${end}
          UNION
          SELECT "author_id" AS user_id FROM "comments" WHERE "created_at" >= ${start} AND "created_at" <= ${end}
          UNION
          SELECT "user_id" AS user_id FROM "reactions" WHERE "created_at" >= ${start} AND "created_at" <= ${end}
        ) active
      `,
    ]);

    return {
      totalUsers,
      newUsers,
      totalStitches,
      newStitches,
      totalComments,
      newComments,
      totalReactions,
      newReactions,
      activeUsers: Number(activeUsersResult[0].count),
      bannedUsers,
      bannedStitches,
    };
  }

  async getEngagement(dto: DateRangeQueryDto) {
    const { start, end } = this.resolveDateRange(dto);

    const [dailyStitches, dailyComments, dailyReactions, topStitches] =
      await Promise.all([
        this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
          SELECT DATE_TRUNC('day', "created_at") AS "date", COUNT(*)::bigint AS "count"
          FROM "stitches"
          WHERE "created_at" >= ${start} AND "created_at" <= ${end}
          GROUP BY DATE_TRUNC('day', "created_at")
          ORDER BY "date"
        `,
        this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
          SELECT DATE_TRUNC('day', "created_at") AS "date", COUNT(*)::bigint AS "count"
          FROM "comments"
          WHERE "created_at" >= ${start} AND "created_at" <= ${end}
          GROUP BY DATE_TRUNC('day', "created_at")
          ORDER BY "date"
        `,
        this.prisma.$queryRaw<
          { date: Date; type: string; count: bigint }[]
        >`
          SELECT DATE_TRUNC('day', "created_at") AS "date", "type", COUNT(*)::bigint AS "count"
          FROM "reactions"
          WHERE "created_at" >= ${start} AND "created_at" <= ${end}
          GROUP BY DATE_TRUNC('day', "created_at"), "type"
          ORDER BY "date"
        `,
        this.prisma.stitch.findMany({
          where: { createdAt: { gte: start, lte: end } },
          orderBy: { upvoteCount: 'desc' },
          take: 5,
          include: {
            author: { select: { username: true } },
          },
        }),
      ]);

    // Merge daily data
    const dateMap = new Map<
      string,
      {
        date: string;
        stitches: number;
        comments: number;
        upvotes: number;
        downvotes: number;
      }
    >();

    const toKey = (d: Date): string => d.toISOString().slice(0, 10);

    for (const row of dailyStitches) {
      const key = toKey(new Date(row.date));
      const entry = dateMap.get(key) || {
        date: key,
        stitches: 0,
        comments: 0,
        upvotes: 0,
        downvotes: 0,
      };
      entry.stitches = Number(row.count);
      dateMap.set(key, entry);
    }

    for (const row of dailyComments) {
      const key = toKey(new Date(row.date));
      const entry = dateMap.get(key) || {
        date: key,
        stitches: 0,
        comments: 0,
        upvotes: 0,
        downvotes: 0,
      };
      entry.comments = Number(row.count);
      dateMap.set(key, entry);
    }

    for (const row of dailyReactions) {
      const key = toKey(new Date(row.date));
      const entry = dateMap.get(key) || {
        date: key,
        stitches: 0,
        comments: 0,
        upvotes: 0,
        downvotes: 0,
      };
      if (row.type === 'UPVOTE') {
        entry.upvotes = Number(row.count);
      } else {
        entry.downvotes = Number(row.count);
      }
      dateMap.set(key, entry);
    }

    const daily = Array.from(dateMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    return {
      daily,
      topStitches: topStitches.map((s) => ({
        id: s.id,
        title: s.title,
        authorUsername: s.author.username,
        upvoteCount: s.upvoteCount,
        downvoteCount: s.downvoteCount,
        commentCount: s.commentCount,
      })),
    };
  }

  async getAiUsage(dto: DateRangeQueryDto) {
    const { start, end } = this.resolveDateRange(dto);
    const rangeFilter = { gte: start, lte: end };

    const [
      totalChats,
      uniqueChatUsers,
      dailyChats,
      totalMessagesResult,
      totalAnalysesResult,
      uniqueAnalysisUsers,
      dailyAnalyses,
      undertoneDistribution,
      seasonDistribution,
    ] = await Promise.all([
      this.prisma.stylingChat.count({ where: { createdAt: rangeFilter } }),
      this.prisma.stylingChat
        .groupBy({
          by: ['userId'],
          where: { createdAt: rangeFilter },
        })
        .then((groups) => groups.length),
      this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
        SELECT DATE_TRUNC('day', "created_at") AS "date", COUNT(*)::bigint AS "count"
        FROM "styling_chats"
        WHERE "created_at" >= ${start} AND "created_at" <= ${end}
        GROUP BY DATE_TRUNC('day', "created_at")
        ORDER BY "date"
      `,
      this.prisma.$queryRaw<[{ total: bigint }]>`
        SELECT COALESCE(SUM(jsonb_array_length("messages")), 0)::bigint AS "total"
        FROM "styling_chats"
        WHERE "created_at" >= ${start} AND "created_at" <= ${end}
      `,
      this.prisma.$queryRaw<[{ total: bigint }]>`
        SELECT COALESCE(SUM("success_count"), 0)::bigint AS "total"
        FROM "facial_analysis_daily_usages"
        WHERE "usage_date" >= ${start} AND "usage_date" <= ${end}
      `,
      this.prisma.facialAnalysisDailyUsage
        .groupBy({
          by: ['userId'],
          where: { usageDate: rangeFilter },
        })
        .then((groups) => groups.length),
      this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
        SELECT DATE_TRUNC('day', "usage_date") AS "date", COALESCE(SUM("success_count"), 0)::bigint AS "count"
        FROM "facial_analysis_daily_usages"
        WHERE "usage_date" >= ${start} AND "usage_date" <= ${end}
        GROUP BY DATE_TRUNC('day', "usage_date")
        ORDER BY "date"
      `,
      this.prisma.facialProfile.groupBy({
        by: ['undertone'],
        _count: true,
      }),
      this.prisma.facialProfile.groupBy({
        by: ['colorSeason'],
        _count: true,
      }),
    ]);

    const byUndertone: Record<string, number> = {};
    for (const row of undertoneDistribution) {
      byUndertone[row.undertone] = row._count;
    }

    const bySeason: Record<string, number> = {};
    for (const row of seasonDistribution) {
      bySeason[row.colorSeason] = row._count;
    }

    return {
      stylist: {
        totalChats,
        totalMessages: Number(totalMessagesResult[0].total),
        uniqueUsers: uniqueChatUsers,
        dailyChats: dailyChats.map((r) => ({
          date: new Date(r.date).toISOString().slice(0, 10),
          count: Number(r.count),
        })),
      },
      facialAnalysis: {
        totalAnalyses: Number(totalAnalysesResult[0].total),
        uniqueUsers: uniqueAnalysisUsers,
        dailyAnalyses: dailyAnalyses.map((r) => ({
          date: new Date(r.date).toISOString().slice(0, 10),
          count: Number(r.count),
        })),
        profileDistribution: {
          byUndertone,
          bySeason,
        },
      },
    };
  }

  async getContent(dto: DateRangeQueryDto) {
    const { start, end } = this.resolveDateRange(dto);
    const rangeFilter = { gte: start, lte: end };

    const [
      totalPublished,
      totalDrafts,
      withImagesResult,
      topTags,
      avgEngagementResult,
    ] = await Promise.all([
      this.prisma.stitch.count({
        where: { createdAt: rangeFilter, isDraft: false, isBanned: false },
      }),
      this.prisma.stitch.count({
        where: { createdAt: rangeFilter, isDraft: true },
      }),
      this.prisma.$queryRaw<[{ with_images: bigint; without_images: bigint }]>`
        SELECT
          COUNT(*) FILTER (WHERE array_length("image_urls", 1) > 0)::bigint AS "with_images",
          COUNT(*) FILTER (WHERE "image_urls" = '{}' OR array_length("image_urls", 1) IS NULL)::bigint AS "without_images"
        FROM "stitches"
        WHERE "created_at" >= ${start} AND "created_at" <= ${end}
      `,
      this.prisma.tag.findMany({
        orderBy: { useCount: 'desc' },
        take: 10,
        select: { name: true, slug: true, useCount: true },
      }),
      this.prisma.$queryRaw<
        [{ avg_upvotes: number; avg_downvotes: number; avg_comments: number }]
      >`
        SELECT
          COALESCE(AVG("upvote_count"), 0)::float AS "avg_upvotes",
          COALESCE(AVG("downvote_count"), 0)::float AS "avg_downvotes",
          COALESCE(AVG("comment_count"), 0)::float AS "avg_comments"
        FROM "stitches"
        WHERE "created_at" >= ${start} AND "created_at" <= ${end}
      `,
    ]);

    return {
      totalPublished,
      totalDrafts,
      withImages: Number(withImagesResult[0].with_images),
      withoutImages: Number(withImagesResult[0].without_images),
      topTags,
      avgEngagement: {
        avgUpvotes: Number(avgEngagementResult[0].avg_upvotes),
        avgDownvotes: Number(avgEngagementResult[0].avg_downvotes),
        avgComments: Number(avgEngagementResult[0].avg_comments),
      },
    };
  }

  async getModeration(dto: DateRangeQueryDto) {
    const { start, end } = this.resolveDateRange(dto);
    const rangeFilter = { gte: start, lte: end };

    const [
      totalReports,
      reportsByReason,
      reportsByStatus,
      dailyReports,
      usersBanned,
      stitchesBanned,
      totalSupport,
      supportByCategory,
      supportByStatus,
    ] = await Promise.all([
      this.prisma.report.count({ where: { createdAt: rangeFilter } }),
      this.prisma.report.groupBy({
        by: ['reason'],
        where: { createdAt: rangeFilter },
        _count: true,
      }),
      this.prisma.report.groupBy({
        by: ['status'],
        where: { createdAt: rangeFilter },
        _count: true,
      }),
      this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
        SELECT DATE_TRUNC('day', "created_at") AS "date", COUNT(*)::bigint AS "count"
        FROM "reports"
        WHERE "created_at" >= ${start} AND "created_at" <= ${end}
        GROUP BY DATE_TRUNC('day', "created_at")
        ORDER BY "date"
      `,
      this.prisma.user.count({
        where: { bannedAt: rangeFilter },
      }),
      this.prisma.stitch.count({
        where: { bannedAt: rangeFilter },
      }),
      this.prisma.supportInquiry.count({ where: { createdAt: rangeFilter } }),
      this.prisma.supportInquiry.groupBy({
        by: ['category'],
        where: { createdAt: rangeFilter },
        _count: true,
      }),
      this.prisma.supportInquiry.groupBy({
        by: ['status'],
        where: { createdAt: rangeFilter },
        _count: true,
      }),
    ]);

    const byReason: Record<string, number> = {};
    for (const row of reportsByReason) {
      byReason[row.reason] = row._count;
    }

    const byStatus: Record<string, number> = {};
    for (const row of reportsByStatus) {
      byStatus[row.status] = row._count;
    }

    const byCategory: Record<string, number> = {};
    for (const row of supportByCategory) {
      byCategory[row.category] = row._count;
    }

    const supportStatus: Record<string, number> = {};
    for (const row of supportByStatus) {
      supportStatus[row.status] = row._count;
    }

    return {
      reports: {
        total: totalReports,
        byReason,
        byStatus,
        dailyReports: dailyReports.map((r) => ({
          date: new Date(r.date).toISOString().slice(0, 10),
          count: Number(r.count),
        })),
      },
      bans: {
        usersBanned,
        stitchesBanned,
      },
      support: {
        total: totalSupport,
        byCategory,
        byStatus: supportStatus,
      },
    };
  }
}
