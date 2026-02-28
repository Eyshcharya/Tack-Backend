// src/support/support.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInquiryDto } from './dto/create-inquiry.dto';
import { QueryInquiriesDto } from './dto/query-inquiries.dto';
import { UpdateInquiryDto } from './dto/update-inquiry.dto';
import { Prisma, SupportInquiry } from '@prisma/client';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

const userSelect = {
  id: true,
  email: true,
  username: true,
  displayName: true,
  avatarUrl: true,
};

@Injectable()
export class SupportService {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    dto: CreateInquiryDto,
  ): Promise<SupportInquiry> {
    return this.prisma.supportInquiry.create({
      data: {
        userId,
        subject: dto.subject,
        category: dto.category,
        message: dto.message,
      },
      include: {
        user: { select: userSelect },
      },
    });
  }

  async findAll(
    query: QueryInquiriesDto,
  ): Promise<PaginatedResponse<SupportInquiry>> {
    const {
      page = 1,
      limit = 20,
      status,
      category,
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    const where: Prisma.SupportInquiryWhereInput = {};

    if (status) {
      where.status = status;
    }

    if (category) {
      where.category = category;
    }

    const [total, data] = await Promise.all([
      this.prisma.supportInquiry.count({ where }),
      this.prisma.supportInquiry.findMany({
        where,
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
        include: {
          user: { select: userSelect },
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

  async findByUser(
    userId: string,
    query: QueryInquiriesDto,
  ): Promise<PaginatedResponse<SupportInquiry>> {
    const {
      page = 1,
      limit = 20,
      status,
      category,
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    const where: Prisma.SupportInquiryWhereInput = { userId };

    if (status) {
      where.status = status;
    }

    if (category) {
      where.category = category;
    }

    const [total, data] = await Promise.all([
      this.prisma.supportInquiry.count({ where }),
      this.prisma.supportInquiry.findMany({
        where,
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
        include: {
          user: { select: userSelect },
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

  async findOne(id: string): Promise<SupportInquiry> {
    const inquiry = await this.prisma.supportInquiry.findUnique({
      where: { id },
      include: {
        user: { select: userSelect },
      },
    });

    if (!inquiry) {
      throw new NotFoundException('Support inquiry not found');
    }

    return inquiry;
  }

  async update(
    id: string,
    dto: UpdateInquiryDto,
  ): Promise<SupportInquiry> {
    await this.findOne(id);

    return this.prisma.supportInquiry.update({
      where: { id },
      data: {
        status: dto.status,
        adminNotes: dto.adminNotes,
      },
      include: {
        user: { select: userSelect },
      },
    });
  }
}
