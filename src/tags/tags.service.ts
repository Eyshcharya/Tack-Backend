// src/tags/tags.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Tag } from '@prisma/client';

@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) {}

  async findAll(): Promise<Tag[]> {
    return this.prisma.tag.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async incrementUseCounts(tagIds: string[]): Promise<void> {
    if (tagIds.length === 0) return;

    await this.prisma.tag.updateMany({
      where: { id: { in: tagIds } },
      data: { useCount: { increment: 1 } },
    });
  }

  async decrementUseCounts(tagIds: string[]): Promise<void> {
    if (tagIds.length === 0) return;

    await this.prisma.tag.updateMany({
      where: { id: { in: tagIds } },
      data: { useCount: { decrement: 1 } },
    });
  }
}
