// src/reports/reports.service.ts
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import { UpdateReportDto } from './dto/update-report.dto';
import { Prisma, Report } from '@prisma/client';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

const userSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
};

const stitchSelect = {
  id: true,
  title: true,
  authorId: true,
  author: { select: userSelect },
  isBanned: true,
  bannedAt: true,
  banReason: true,
};

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreateReportDto): Promise<Report> {
    // Verify stitch exists
    const stitch = await this.prisma.stitch.findUnique({
      where: { id: dto.stitchId },
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    // Check for duplicate report from the same user
    const existingReport = await this.prisma.report.findUnique({
      where: {
        userId_stitchId: {
          userId,
          stitchId: dto.stitchId,
        },
      },
    });

    if (existingReport) {
      throw new ConflictException('You have already reported this stitch');
    }

    return this.prisma.report.create({
      data: {
        userId,
        stitchId: dto.stitchId,
        reason: dto.reason,
        description: dto.description || null,
      },
      include: {
        user: { select: userSelect },
        stitch: { select: stitchSelect },
      },
    });
  }

  async findAll(query: QueryReportsDto): Promise<PaginatedResponse<Report>> {
    const {
      page = 1,
      limit = 20,
      status,
      reason,
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    const where: Prisma.ReportWhereInput = {};

    if (status) {
      where.status = status;
    }

    if (reason) {
      where.reason = reason;
    }

    const [total, data] = await Promise.all([
      this.prisma.report.count({ where }),
      this.prisma.report.findMany({
        where,
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
        include: {
          user: { select: userSelect },
          stitch: { select: stitchSelect },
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

  async findOne(id: string): Promise<Report> {
    const report = await this.prisma.report.findUnique({
      where: { id },
      include: {
        user: { select: userSelect },
        stitch: { select: stitchSelect },
      },
    });

    if (!report) {
      throw new NotFoundException('Report not found');
    }

    return report;
  }

  async update(id: string, dto: UpdateReportDto): Promise<Report> {
    // Verify report exists
    await this.findOne(id);

    return this.prisma.report.update({
      where: { id },
      data: {
        status: dto.status,
        adminNotes: dto.adminNotes,
      },
      include: {
        user: { select: userSelect },
        stitch: { select: stitchSelect },
      },
    });
  }
}
