// src/admin/admin.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupportService } from '../support/support.service';
import { ReportsService } from '../reports/reports.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StitchesService } from '../stitches/stitches.service';
import { QueryInquiriesDto } from '../support/dto/query-inquiries.dto';
import { QueryReportsDto } from '../reports/dto/query-reports.dto';
import { BanStitchDto } from './dto/ban-stitch.dto';
import { BanUserDto } from './dto/ban-user.dto';
import { QueryBannableUsersDto } from './dto/query-bannable-users.dto';
import { QueryAllUsersDto } from './dto/query-all-users.dto';
import { QueryBannedStitchesDto } from './dto/query-banned-stitches.dto';
import { NotificationType } from '@prisma/client';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

export interface BannableUser {
  id: string;
  username: string;
  displayName: string | null;
  email: string;
  avatarUrl: string | null;
  reportCount: number;
}

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private supportService: SupportService,
    private reportsService: ReportsService,
    private notificationsService: NotificationsService,
    private stitchesService: StitchesService,
  ) {}

  async getSupportInquiries(query: QueryInquiriesDto) {
    return this.supportService.findAll(query);
  }

  async getReportedStitches(query: QueryReportsDto) {
    return this.reportsService.findAll(query);
  }

  async banStitch(dto: BanStitchDto, adminId: string) {
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: dto.stitchId },
      include: {
        author: {
          select: { id: true, username: true, displayName: true },
        },
      },
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    if (stitch.isBanned) {
      throw new BadRequestException('Stitch is already banned');
    }

    // Ban the stitch
    const bannedStitch = await this.prisma.stitch.update({
      where: { id: dto.stitchId },
      data: {
        isBanned: true,
        bannedAt: new Date(),
        banReason: dto.reason,
        bannedBy: adminId,
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Auto-resolve all related reports
    await this.prisma.report.updateMany({
      where: {
        stitchId: dto.stitchId,
        status: { in: ['PENDING', 'REVIEWING'] },
      },
      data: {
        status: 'RESOLVED',
        adminNotes: `Stitch banned by admin. Reason: ${dto.reason}`,
      },
    });

    // Notify the stitch author
    await this.notificationsService.createNotification({
      userId: stitch.authorId,
      type: NotificationType.STITCH_BANNED,
      title: 'Your stitch has been banned',
      body: `Your stitch "${stitch.title}" has been banned. Reason: ${dto.reason}`,
      data: {
        stitchId: stitch.id,
        reason: dto.reason,
      },
    });

    return bannedStitch;
  }

  async getBannableUsers(
    query: QueryBannableUsersDto,
  ): Promise<PaginatedResponse<BannableUser>> {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    // Get start of current month
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Find users with ≥25 reports on their stitches in the current month
    const result = await this.prisma.$queryRaw<
      (BannableUser & { total_count: number })[]
    >`
      SELECT
        u."id",
        u."username",
        u."display_name" AS "displayName",
        u."email",
        u."avatar_url" AS "avatarUrl",
        COUNT(r."id")::int AS "reportCount",
        COUNT(*) OVER()::int AS "total_count"
      FROM "users" u
      JOIN "stitches" s ON s."author_id" = u."id"
      JOIN "reports" r ON r."stitch_id" = s."id"
      WHERE r."created_at" >= ${monthStart}
        AND u."is_banned" = false
      GROUP BY u."id", u."username", u."display_name", u."email", u."avatar_url"
      HAVING COUNT(r."id") >= 25
      ORDER BY COUNT(r."id") DESC
      LIMIT ${limit} OFFSET ${skip}
    `;

    const total = result.length > 0 ? result[0].total_count : 0;
    const totalPages = Math.ceil(total / limit);

    const data: BannableUser[] = result.map(
      ({ total_count: _, ...user }) => user,
    );

    return { data, total, page, totalPages };
  }

  async getAllUsers(query: QueryAllUsersDto): Promise<PaginatedResponse<any>> {
    const { page = 1, limit = 20, search, role } = query;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (role) {
      where.role = role;
    }

    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          avatarUrl: true,
          role: true,
          isBanned: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return { data, total, page, totalPages };
  }

  async banUser(dto: BanUserDto, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.isBanned) {
      throw new BadRequestException('User is already banned');
    }

    if (user.role === 'ADMIN') {
      throw new BadRequestException('Cannot ban an admin user');
    }

    const bannedUser = await this.prisma.user.update({
      where: { id: dto.userId },
      data: {
        isBanned: true,
        bannedAt: new Date(),
        banReason: dto.reason,
        banExpiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        bannedBy: adminId,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        avatarUrl: true,
        isBanned: true,
        bannedAt: true,
        banReason: true,
        banExpiresAt: true,
      },
    });

    // Notify the user
    await this.notificationsService.createNotification({
      userId: dto.userId,
      type: NotificationType.USER_BANNED,
      title: 'Your account has been banned',
      body: dto.expiresAt
        ? `Your account has been banned until ${new Date(dto.expiresAt).toISOString()}. Reason: ${dto.reason}`
        : `Your account has been permanently banned. Reason: ${dto.reason}`,
      data: {
        reason: dto.reason,
        expiresAt: dto.expiresAt || null,
      },
    });

    return bannedUser;
  }

  async getBannedStitches(
    query: QueryBannedStitchesDto,
  ): Promise<PaginatedResponse<any>> {
    const { page = 1, limit = 20, search } = query;
    const skip = (page - 1) * limit;

    const where: any = { isBanned: true };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
        { author: { username: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.stitch.findMany({
        where,
        include: {
          author: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            },
          },
          tags: true,
        },
        orderBy: { bannedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.stitch.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return { data, total, page, totalPages };
  }

  async getStitchById(stitchId: string) {
    return this.stitchesService.findOne(stitchId, undefined, true);
  }
}
