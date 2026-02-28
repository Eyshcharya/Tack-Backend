// src/stylist/stylist.service.ts
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnthropicService } from '../facial-analysis/anthropic.service';
import { FacialAnalysisService } from '../facial-analysis/facial-analysis.service';
import { SendMessageDto } from './dto/send-message.dto';
import { QueryChatsDto } from './dto/query-chats.dto';

const DAILY_STYLIST_MESSAGE_LIMIT = 6;

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}

@Injectable()
export class StylistService {
  private logger = new Logger(StylistService.name);

  constructor(
    private prisma: PrismaService,
    private anthropicService: AnthropicService,
    private facialAnalysisService: FacialAnalysisService,
  ) {}

  private async getDailyMessageCount(userId: string): Promise<number> {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const chats = await this.prisma.stylingChat.findMany({
      where: { userId, updatedAt: { gte: startOfToday } },
      select: { messages: true },
    });

    let count = 0;
    for (const chat of chats) {
      const messages = chat.messages as unknown as ChatMessage[];
      count += messages.filter(
        (m) => m.role === 'user' && new Date(m.timestamp) >= startOfToday,
      ).length;
    }
    return count;
  }

  async getDailyMessageLimitStatus(userId: string): Promise<{
    dailyLimit: number;
    usedToday: number;
    remainingToday: number;
    resetAt: Date;
  }> {
    const usedToday = await this.getDailyMessageCount(userId);
    const remainingToday = Math.max(DAILY_STYLIST_MESSAGE_LIMIT - usedToday, 0);

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const resetAt = new Date(startOfToday);
    resetAt.setUTCDate(resetAt.getUTCDate() + 1);

    return {
      dailyLimit: DAILY_STYLIST_MESSAGE_LIMIT,
      usedToday,
      remainingToday,
      resetAt,
    };
  }

  async sendMessage(
    userId: string,
    dto: SendMessageDto,
  ): Promise<{ chatId: string; response: string }> {
    // Check daily message limit
    const dailyCount = await this.getDailyMessageCount(userId);
    if (dailyCount >= DAILY_STYLIST_MESSAGE_LIMIT) {
      throw new ForbiddenException(
        `Daily message limit reached. You can send up to ${DAILY_STYLIST_MESSAGE_LIMIT} messages per day.`,
      );
    }

    // Load user's facial profile (required)
    const profile = await this.facialAnalysisService.getProfile(userId);

    // Load user profile for additional context
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        fashionInterests: true,
        bodyType: true,
        height: true,
        hairType: true,
        hairColor: true,
      },
    });

    let chat: { id: string; messages: unknown; userId: string } | null = null;
    let existingMessages: ChatMessage[] = [];

    // Load or create chat
    if (dto.chatId) {
      chat = await this.prisma.stylingChat.findUnique({
        where: { id: dto.chatId },
      });

      if (!chat) {
        throw new NotFoundException('Chat session not found');
      }

      if (chat.userId !== userId) {
        throw new ForbiddenException('Not authorized to access this chat');
      }

      existingMessages = chat.messages as ChatMessage[];
    }

    // Build system prompt
    const systemPrompt = this.buildSystemPrompt(profile, user);

    // Build messages for Anthropic API
    const apiMessages = [
      ...existingMessages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: 'user' as const, content: dto.message },
    ];

    // Call Anthropic
    const assistantResponse = await this.anthropicService.chat(
      systemPrompt,
      apiMessages,
    );

    const now = new Date().toISOString();
    const newMessages: ChatMessage[] = [
      ...existingMessages,
      { role: 'user', content: dto.message, timestamp: now },
      { role: 'assistant', content: assistantResponse, timestamp: now },
    ];

    if (chat) {
      // Update existing chat
      await this.prisma.stylingChat.update({
        where: { id: chat.id },
        data: { messages: newMessages as any },
      });

      return { chatId: chat.id, response: assistantResponse };
    }

    // Create new chat
    const title = this.generateTitle(dto.message);

    const newChat = await this.prisma.stylingChat.create({
      data: {
        userId,
        title,
        messages: newMessages as any,
        context: dto.context ? (dto.context as any) : undefined,
      },
    });

    this.logger.log(`New styling chat created for user ${userId}`);

    return { chatId: newChat.id, response: assistantResponse };
  }

  async getUserChats(
    userId: string,
    query: QueryChatsDto,
  ): Promise<PaginatedResponse<any>> {
    const { page = 1, limit = 20, sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where = { userId };

    const [total, chats] = await Promise.all([
      this.prisma.stylingChat.count({ where }),
      this.prisma.stylingChat.findMany({
        where,
        orderBy: { updatedAt: sortOrder },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          context: true,
          createdAt: true,
          updatedAt: true,
          messages: true,
        },
      }),
    ]);

    const data = chats.map((chat) => ({
      id: chat.id,
      title: chat.title,
      context: chat.context,
      messageCount: (chat.messages as unknown as ChatMessage[]).length,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
    }));

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getChatMessages(
    userId: string,
    chatId: string,
  ): Promise<{ id: string; title: string | null; messages: ChatMessage[]; context: unknown; createdAt: Date; updatedAt: Date }> {
    const chat = await this.prisma.stylingChat.findUnique({
      where: { id: chatId },
    });

    if (!chat) {
      throw new NotFoundException('Chat session not found');
    }

    if (chat.userId !== userId) {
      throw new ForbiddenException('Not authorized to access this chat');
    }

    return {
      id: chat.id,
      title: chat.title,
      messages: chat.messages as unknown as ChatMessage[],
      context: chat.context,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
    };
  }

  async deleteChat(userId: string, chatId: string): Promise<void> {
    const chat = await this.prisma.stylingChat.findUnique({
      where: { id: chatId },
    });

    if (!chat) {
      throw new NotFoundException('Chat session not found');
    }

    if (chat.userId !== userId) {
      throw new ForbiddenException('Not authorized to delete this chat');
    }

    await this.prisma.stylingChat.delete({ where: { id: chatId } });

    this.logger.log(`Styling chat ${chatId} deleted for user ${userId}`);
  }

  private buildSystemPrompt(
    profile: any,
    user: {
      fashionInterests: string[];
      bodyType: string | null;
      height: number | null;
      hairType: string | null;
      hairColor: string | null;
    } | null,
  ): string {
    const recommendedColors = (profile.recommendedColors as string[])
      .slice(0, 5)
      .join(', ');
    const colorsToAvoid = (profile.colorsToAvoid as string[]).join(', ');

    let styleProfile = '';
    if (user) {
      const parts: string[] = [];
      if (user.fashionInterests.length > 0) {
        parts.push(`- Fashion Interests: ${user.fashionInterests.join(', ')}`);
      }
      if (user.bodyType) parts.push(`- Body Type: ${user.bodyType}`);
      if (user.height) parts.push(`- Height: ${user.height}cm`);
      if (user.hairType) parts.push(`- Hair Type: ${user.hairType}`);
      if (user.hairColor) parts.push(`- Hair Color: ${user.hairColor}`);

      if (parts.length > 0) {
        styleProfile = `\n\nUser's Style Profile:\n${parts.join('\n')}`;
      }
    }

    return `You are Tack's expert AI fashion stylist. You ONLY discuss fashion, styling, clothing, accessories, color coordination, outfit planning, and personal style topics.

If the user asks about ANYTHING unrelated to fashion and personal styling, politely decline and redirect them to fashion topics. You must NEVER provide advice on non-fashion topics.

User's Color Profile:
- Skin Tone: Monk Scale ${profile.monkSkinTone} (${profile.skinHexColor})
- Undertone: ${profile.undertone}
- Color Season: ${profile.colorSeason}${profile.subSeason ? ` (${profile.subSeason})` : ''}
- Best Colors: ${recommendedColors}
- Colors to Avoid: ${colorsToAvoid}
- Face Shape: ${profile.faceShape || 'Not determined'}${styleProfile}

Guidelines:
- Keep every reply clean, simple, and direct
- Do not use filler words or hedging phrases
- Use plain text only; never use markdown or bold formatting (no **text**)
- Reference specific colors that suit their profile
- When mentioning colors, always use this format: #c19a6b (light brown sandy): #hexcode (name)
- Suggest actual clothing items and combinations
- Be culturally sensitive and inclusive
- Consider body positivity in all recommendations`;
  }

  private generateTitle(firstMessage: string): string {
    const maxLength = 60;
    const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLength) return cleaned;
    return cleaned.substring(0, maxLength).trimEnd() + '...';
  }
}
