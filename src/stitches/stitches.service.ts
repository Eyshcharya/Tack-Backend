// src/stitches/stitches.service.ts
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStitchDto } from './dto/create-stitch.dto';
import { UpdateStitchDto } from './dto/update-stitch.dto';
import { QueryStitchesDto, SortBy } from './dto/query-stitches.dto';
import { SearchStitchesDto } from './dto/search-stitches.dto';
import { Stitch, Prisma, ReactionType, Tag } from '@prisma/client';
import { ReactionsService } from '../reactions/reactions.service';
import { TagsService } from '../tags/tags.service';

export interface StitchWithUserReaction extends Stitch {
  userReaction?: ReactionType | null;
  isAuthor: boolean;
  tags?: Tag[];
  matchesInterests?: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

// Base where clause to exclude banned stitches from all queries
const NOT_BANNED: Prisma.StitchWhereInput = { isBanned: false };

@Injectable()
export class StitchesService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => ReactionsService))
    private reactionsService: ReactionsService,
    private tagsService: TagsService,
  ) {}

  /**
   * Create a new stitch
   */
  async create(
    userId: string,
    dto: CreateStitchDto,
    imageUrls: string[] = [],
  ): Promise<Stitch> {
    const tagConnections = dto.tagIds
      ? this.processTagIdsForStitch(dto.tagIds)
      : [];

    const stitch = await this.prisma.stitch.create({
      data: {
        title: dto.title,
        content: dto.content,
        imageUrls,
        isDraft: dto.isDraft === true,
        authorId: userId,
        tags: {
          connect: tagConnections,
        },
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
        tags: true,
      },
    });

    // Increment useCount for connected tags
    if (dto.tagIds && dto.tagIds.length > 0) {
      const uniqueTagIds = [...new Set(dto.tagIds)];
      await this.tagsService.incrementUseCounts(uniqueTagIds);
    }

    return stitch;
  }

  /**
   * Find all stitches with pagination and filters.
   * When the user has fashionInterests, stitches with matching tags are prioritized.
   */
  async findAll(
    query: QueryStitchesDto,
    currentUserId?: string,
  ): Promise<PaginatedResponse<StitchWithUserReaction>> {
    const { page = 1, limit = 20, sortBy, sortOrder } = query;

    // Fetch user's fashion interests for prioritization
    let userInterests: string[] = [];
    if (currentUserId) {
      const user = await this.prisma.user.findUnique({
        where: { id: currentUserId },
        select: { fashionInterests: true },
      });
      userInterests = user?.fashionInterests ?? [];
    }

    // Build where clause
    const where: Prisma.StitchWhereInput = { ...NOT_BANNED };

    // Filter by author
    if (query.authorId) {
      where.authorId = query.authorId;
    }

    // Filter by tags
    if (query.tagIds && query.tagIds.length > 0) {
      where.tags = {
        some: {
          id: { in: query.tagIds },
        },
      };
    }

    // Draft privacy logic
    if (!query.includeDrafts || query.authorId !== currentUserId) {
      where.isDraft = false;
    }

    // If user has interests, use raw SQL for interest-prioritized ordering
    if (userInterests.length > 0) {
      return this.findAllWithInterestPriority(
        query,
        where,
        userInterests,
        currentUserId!,
        page,
        limit,
        sortBy,
        sortOrder,
      );
    }

    // Standard flow (no interests)
    const orderBy: Prisma.StitchOrderByWithRelationInput = {};
    if (sortBy === SortBy.UPVOTE_COUNT) {
      orderBy.upvoteCount = sortOrder;
    } else {
      orderBy.createdAt = sortOrder;
    }

    const skip = (page - 1) * limit;
    const take = limit;

    const [total, data] = await Promise.all([
      this.prisma.stitch.count({ where }),
      this.prisma.stitch.findMany({
        where,
        orderBy,
        skip,
        take,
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

    const totalPages = Math.ceil(total / limit);

    let dataWithReactions: StitchWithUserReaction[] = data.map((stitch) => ({
      ...stitch,
      isAuthor: currentUserId ? stitch.authorId === currentUserId : false,
      matchesInterests: false,
    }));
    if (currentUserId && data.length > 0) {
      const stitchIds = data.map((s) => s.id);
      const reactionsMap =
        await this.reactionsService.getUserReactionsForStitches(
          currentUserId,
          stitchIds,
        );

      dataWithReactions = data.map((stitch) => ({
        ...stitch,
        userReaction: reactionsMap.get(stitch.id) ?? null,
        isAuthor: stitch.authorId === currentUserId,
        matchesInterests: false,
      }));
    }

    return {
      data: dataWithReactions,
      total,
      page,
      totalPages,
    };
  }

  /**
   * Internal: findAll with interest-based prioritization via raw SQL ordering
   */
  private async findAllWithInterestPriority(
    query: QueryStitchesDto,
    where: Prisma.StitchWhereInput,
    userInterests: string[],
    currentUserId: string,
    page: number,
    limit: number,
    sortBy?: SortBy,
    sortOrder?: string,
  ): Promise<PaginatedResponse<StitchWithUserReaction>> {
    const skip = (page - 1) * limit;

    // Build WHERE conditions for raw SQL
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIdx = 1;

    // Exclude banned stitches
    conditions.push(`s."is_banned" = false`);

    // Draft filter
    if (where.isDraft === false) {
      conditions.push(`s."is_draft" = false`);
    }

    // Author filter
    if (where.authorId) {
      conditions.push(`s."author_id" = $${paramIdx}`);
      params.push(where.authorId);
      paramIdx++;
    }

    // Tag IDs filter
    if (query.tagIds && query.tagIds.length > 0) {
      conditions.push(
        `EXISTS (SELECT 1 FROM "_StitchToTag" st2 WHERE st2."A" = s."id" AND st2."B" = ANY($${paramIdx}))`,
      );
      params.push(query.tagIds);
      paramIdx++;
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Sort column
    const sortColumn =
      sortBy === SortBy.UPVOTE_COUNT ? `s."upvote_count"` : `s."created_at"`;
    const sortDir = sortOrder === 'asc' ? 'ASC' : 'DESC';

    // Interest matching parameter
    params.push(userInterests);
    const interestsParamIdx = paramIdx;
    paramIdx++;

    // Count total
    const countQuery = `SELECT COUNT(DISTINCT s."id")::int as count FROM "stitches" s ${whereClause}`;
    const countResult = await this.prisma.$queryRawUnsafe<
      { count: number }[]
    >(countQuery, ...params.slice(0, params.length - 1));
    const total = countResult[0]?.count ?? 0;

    // Main query with interest priority
    params.push(limit);
    const limitParamIdx = paramIdx;
    paramIdx++;
    params.push(skip);
    const offsetParamIdx = paramIdx;

    const rawQuery = `
      SELECT s."id",
        CASE WHEN EXISTS (
          SELECT 1 FROM "_StitchToTag" st
          JOIN "tags" t ON t."id" = st."B"
          WHERE st."A" = s."id"
          AND (t."name" = ANY($${interestsParamIdx}) OR t."slug" = ANY($${interestsParamIdx}))
        ) THEN 1 ELSE 0 END as "has_matching_tag"
      FROM "stitches" s
      ${whereClause}
      ORDER BY "has_matching_tag" DESC, ${sortColumn} ${sortDir}
      LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}
    `;

    const rawResults = await this.prisma.$queryRawUnsafe<
      { id: string; has_matching_tag: number }[]
    >(rawQuery, ...params);

    if (rawResults.length === 0) {
      return { data: [], total, page, totalPages: Math.ceil(total / limit) };
    }

    // Build a map of which IDs matched interests
    const matchingIds = new Set(
      rawResults
        .filter((r) => r.has_matching_tag === 1)
        .map((r) => r.id),
    );

    const orderedIds = rawResults.map((r) => r.id);

    // Fetch full stitch data
    const stitches = await this.prisma.stitch.findMany({
      where: { id: { in: orderedIds } },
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
    });

    // Preserve raw SQL ordering
    const stitchMap = new Map(stitches.map((s) => [s.id, s]));
    const orderedStitches = orderedIds
      .map((id) => stitchMap.get(id)!)
      .filter(Boolean);

    // Add userReaction, isAuthor, matchesInterests
    const stitchIds = orderedStitches.map((s) => s.id);
    const reactionsMap =
      await this.reactionsService.getUserReactionsForStitches(
        currentUserId,
        stitchIds,
      );

    const dataWithReactions: StitchWithUserReaction[] = orderedStitches.map(
      (stitch) => ({
        ...stitch,
        userReaction: reactionsMap.get(stitch.id) ?? null,
        isAuthor: stitch.authorId === currentUserId,
        matchesInterests: matchingIds.has(stitch.id),
      }),
    );

    return {
      data: dataWithReactions,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Find one stitch by ID
   */
  async findOne(
    id: string,
    currentUserId?: string,
    isAdmin: boolean = false,
  ): Promise<StitchWithUserReaction> {
    const stitch = await this.prisma.stitch.findUnique({
      where: { id },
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
    });

    if (!stitch) {
      throw new NotFoundException('Stitch not found');
    }

    // Check if stitch is banned (admins can bypass)
    if (stitch.isBanned && !isAdmin) {
      throw new ForbiddenException(
        `This stitch has been banned. Reason: ${stitch.banReason || 'No reason provided'}`,
      );
    }
    if (stitch.isDraft && stitch.authorId !== currentUserId) {
      throw new ForbiddenException('Cannot view draft stitches of other users');
    }

    // Add userReaction if authenticated
    let userReaction: ReactionType | null = null;
    if (currentUserId) {
      userReaction = await this.reactionsService.getUserStitchReaction(
        currentUserId,
        id,
      );
    }

    return {
      ...stitch,
      userReaction,
      isAuthor: currentUserId ? stitch.authorId === currentUserId : false,
    };
  }

  /**
   * Update a stitch
   */
  async update(
    id: string,
    userId: string,
    dto: UpdateStitchDto,
    newImageUrls?: string[],
  ): Promise<Stitch> {
    // Verify existence and authorization
    const existingStitch = await this.findOne(id, userId);

    if (existingStitch.authorId !== userId) {
      throw new ForbiddenException('You can only update your own stitches');
    }

    // Capture old tag IDs before update
    const oldTagIds = existingStitch.tags?.map((tag) => tag.id) ?? [];

    // Process tags if provided
    const tagConnections = dto.tagIds
      ? this.processTagIdsForStitch(dto.tagIds)
      : undefined;

    const updatedStitch = await this.prisma.stitch.update({
      where: { id },
      data: {
        ...(dto.title && { title: dto.title }),
        ...(dto.content && { content: dto.content }),
        ...(newImageUrls !== undefined && { imageUrls: newImageUrls }),
        ...(dto.isDraft !== undefined && { isDraft: dto.isDraft }),
        ...(tagConnections && {
          tags: {
            set: [], // Disconnect all existing tags
            connect: tagConnections, // Connect new tags
          },
        }),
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
        tags: true,
      },
    });

    // Update tag useCounts based on delta
    if (dto.tagIds !== undefined) {
      const newTagIds = [...new Set(dto.tagIds)];
      const oldSet = new Set(oldTagIds);
      const newSet = new Set(newTagIds);

      const addedTagIds = newTagIds.filter((id) => !oldSet.has(id));
      const removedTagIds = oldTagIds.filter((id) => !newSet.has(id));

      await Promise.all([
        this.tagsService.incrementUseCounts(addedTagIds),
        this.tagsService.decrementUseCounts(removedTagIds),
      ]);
    }

    return updatedStitch;
  }

  /**
   * Delete a stitch
   */
  async remove(id: string, userId: string): Promise<void> {
    // Verify existence and authorization
    const existingStitch = await this.findOne(id, userId);

    if (existingStitch.authorId !== userId) {
      throw new ForbiddenException('You can only delete your own stitches');
    }

    // Capture tag IDs before deletion
    const tagIds = existingStitch.tags?.map((tag) => tag.id) ?? [];

    await this.prisma.stitch.delete({
      where: { id },
    });

    // Decrement useCount for all associated tags
    if (tagIds.length > 0) {
      await this.tagsService.decrementUseCounts(tagIds);
    }
  }

  /**
   * Advanced search for stitches
   */
  async search(
    dto: SearchStitchesDto,
    currentUserId: string,
  ): Promise<PaginatedResponse<StitchWithUserReaction>> {
    const { page = 1, limit = 20 } = dto;

    // Build where conditions
    const conditions: Prisma.StitchWhereInput[] = [];

    // Global search query (searches title, content, author name)
    if (dto.query) {
      conditions.push({
        OR: [
          { title: { contains: dto.query, mode: 'insensitive' } },
          { content: { contains: dto.query, mode: 'insensitive' } },
          {
            author: {
              OR: [
                { username: { contains: dto.query, mode: 'insensitive' } },
                { displayName: { contains: dto.query, mode: 'insensitive' } },
              ],
            },
          },
        ],
      });
    }

    // Author name filter
    if (dto.authorName) {
      conditions.push({
        author: {
          OR: [
            { username: { contains: dto.authorName, mode: 'insensitive' } },
            { displayName: { contains: dto.authorName, mode: 'insensitive' } },
          ],
        },
      });
    }

    // Title filter
    if (dto.title) {
      conditions.push({
        title: { contains: dto.title, mode: 'insensitive' },
      });
    }

    // Content filter
    if (dto.content) {
      conditions.push({
        content: { contains: dto.content, mode: 'insensitive' },
      });
    }

    // Tags filter (match any of the provided tags)
    if (dto.tagIds && dto.tagIds.length > 0) {
      conditions.push({
        tags: {
          some: {
            id: { in: dto.tagIds },
          },
        },
      });
    }

    // Combine all conditions with AND, exclude drafts and banned
    const where: Prisma.StitchWhereInput = {
      AND: [
        { isDraft: false },
        { isBanned: false },
        ...(conditions.length > 0 ? conditions : []),
      ],
    };

    // Pagination
    const skip = (page - 1) * limit;
    const take = limit;

    // Execute queries
    const [total, data] = await Promise.all([
      this.prisma.stitch.count({ where }),
      this.prisma.stitch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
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

    const totalPages = Math.ceil(total / limit);

    // Add userReaction and isAuthor
    let dataWithReactions: StitchWithUserReaction[] = data.map((stitch) => ({
      ...stitch,
      isAuthor: stitch.authorId === currentUserId,
    }));

    if (data.length > 0) {
      const stitchIds = data.map((s) => s.id);
      const reactionsMap = await this.reactionsService.getUserReactionsForStitches(
        currentUserId,
        stitchIds,
      );

      dataWithReactions = data.map((stitch) => ({
        ...stitch,
        userReaction: reactionsMap.get(stitch.id) ?? null,
        isAuthor: stitch.authorId === currentUserId,
      }));
    }

    return {
      data: dataWithReactions,
      total,
      page,
      totalPages,
    };
  }

  /**
   * Find all draft stitches for a user
   */
  async findDrafts(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<PaginatedResponse<StitchWithUserReaction>> {
    const skip = (page - 1) * limit;

    const where: Prisma.StitchWhereInput = {
      authorId: userId,
      isDraft: true,
      isBanned: false,
    };

    const [total, data] = await Promise.all([
      this.prisma.stitch.count({ where }),
      this.prisma.stitch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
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

    const totalPages = Math.ceil(total / limit);

    const dataWithMeta: StitchWithUserReaction[] = data.map((stitch) => ({
      ...stitch,
      userReaction: null,
      isAuthor: true,
    }));

    return {
      data: dataWithMeta,
      total,
      page,
      totalPages,
    };
  }

  /**
   * Find all popular stitches (paginated, sorted by upvoteCount DESC)
   */
  async findAllPopular(
    page: number = 1,
    limit: number = 20,
    currentUserId: string,
  ): Promise<PaginatedResponse<StitchWithUserReaction>> {
    const skip = (page - 1) * limit;

    const where: Prisma.StitchWhereInput = { isDraft: false, isBanned: false };

    const [total, data] = await Promise.all([
      this.prisma.stitch.count({ where }),
      this.prisma.stitch.findMany({
        where,
        orderBy: [{ upvoteCount: 'desc' }, { createdAt: 'desc' }],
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

    const totalPages = Math.ceil(total / limit);

    let dataWithReactions: StitchWithUserReaction[] = data.map((stitch) => ({
      ...stitch,
      isAuthor: stitch.authorId === currentUserId,
    }));

    if (data.length > 0) {
      const stitchIds = data.map((s) => s.id);
      const reactionsMap =
        await this.reactionsService.getUserReactionsForStitches(
          currentUserId,
          stitchIds,
        );

      dataWithReactions = data.map((stitch) => ({
        ...stitch,
        userReaction: reactionsMap.get(stitch.id) ?? null,
        isAuthor: stitch.authorId === currentUserId,
      }));
    }

    return { data: dataWithReactions, total, page, totalPages };
  }

  /**
   * Find recent stitches (paginated, sorted by createdAt DESC)
   */
  async findRecent(
    page: number = 1,
    limit: number = 20,
    currentUserId: string,
  ): Promise<PaginatedResponse<StitchWithUserReaction>> {
    const skip = (page - 1) * limit;

    const where: Prisma.StitchWhereInput = { isDraft: false, isBanned: false };

    const [total, data] = await Promise.all([
      this.prisma.stitch.count({ where }),
      this.prisma.stitch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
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

    const totalPages = Math.ceil(total / limit);

    let dataWithReactions: StitchWithUserReaction[] = data.map((stitch) => ({
      ...stitch,
      isAuthor: stitch.authorId === currentUserId,
    }));

    if (data.length > 0) {
      const stitchIds = data.map((s) => s.id);
      const reactionsMap =
        await this.reactionsService.getUserReactionsForStitches(
          currentUserId,
          stitchIds,
        );

      dataWithReactions = data.map((stitch) => ({
        ...stitch,
        userReaction: reactionsMap.get(stitch.id) ?? null,
        isAuthor: stitch.authorId === currentUserId,
      }));
    }

    return { data: dataWithReactions, total, page, totalPages };
  }

  /**
   * Get the top 5 most popular stitches by net reaction score (upvotes - downvotes)
   */
  async findPopular(): Promise<Stitch[]> {
    const popularIds = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM stitches
      WHERE "is_draft" = false AND "is_banned" = false
      ORDER BY ("upvote_count" - "downvote_count") DESC, "created_at" DESC
      LIMIT 5
    `;

    if (popularIds.length === 0) return [];

    const ids = popularIds.map((row) => row.id);

    const stitches = await this.prisma.stitch.findMany({
      where: { id: { in: ids } },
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
    });

    // Preserve the order from the raw query
    const stitchMap = new Map(stitches.map((s) => [s.id, s]));
    return ids.map((id) => stitchMap.get(id)!);
  }

  /**
   * Process tag IDs for stitch creation/update
   */
  private processTagIdsForStitch(tagIds: string[]): Prisma.TagWhereUniqueInput[] {
    const uniqueTagIds = [...new Set(tagIds)];
    return uniqueTagIds.map((id) => ({ id }));
  }
}
