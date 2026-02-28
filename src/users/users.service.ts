import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@prisma/client';
import { QueryUserStitchesDto } from './dto/query-user-stitches.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { username } });
  }

  async create(data: {
    email: string;
    username: string;
    passwordHash: string;
    displayName?: string;
  }): Promise<User> {
    const existingEmail = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existingEmail) {
      throw new ConflictException('Email already in use');
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { username: data.username },
    });
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

    return this.prisma.user.create({ data });
  }

  async updateProfile(
    id: string,
    data: {
      displayName?: string;
      bio?: string;
      avatarUrl?: string;
      fashionInterests?: string[];
      height?: number;
      bodyType?: string;
      weight?: string;
      hairType?: string;
      hairColor?: string;
      faceImageUrl?: string;
    },
  ): Promise<User> {
    await this.findById(id);
    return this.prisma.user.update({ where: { id }, data });
  }

  /**
   * Check if email is already taken
   */
  async isEmailTaken(email: string): Promise<boolean> {
    const user = await this.findByEmail(email);
    return !!user;
  }

  /**
   * Check if username is already taken
   */
  async isUsernameTaken(username: string): Promise<boolean> {
    const user = await this.findByUsername(username);
    return !!user;
  }

  /**
   * Get user profile (excludes sensitive data)
   */
  async getProfile(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        fashionInterests: true,
        height: true,
        bodyType: true,
        weight: true,
        hairType: true,
        hairColor: true,
        faceImageUrl: true,
        createdAt: true,
        facialConsentAt: true,
        // Include facial profile if exists
        facialProfile: {
          select: {
            monkSkinTone: true,
            undertone: true,
            colorSeason: true,
            subSeason: true,
            recommendedColors: true,
          },
        },
      },
    });
  }

  async getPublicProfile(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async getPublicStitchesByUsername(
    username: string,
    query: QueryUserStitchesDto,
  ) {
    const { page = 1, limit = 20, sortOrder = 'desc', images } = query;
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const where: any = {
      authorId: user.id,
      isDraft: false,
      isBanned: false,
    };

    if (images === 'with_images') {
      where.imageUrls = { isEmpty: false };
    } else if (images === 'without_images') {
      where.imageUrls = { isEmpty: true };
    }
    const skip = (page - 1) * limit;

    const [total, data] = await Promise.all([
      this.prisma.stitch.count({ where }),
      this.prisma.stitch.findMany({
        where,
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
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
      }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }
}
