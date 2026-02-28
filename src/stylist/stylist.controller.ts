// src/stylist/stylist.controller.ts
import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { StylistService } from './stylist.service';
import { SendMessageDto } from './dto/send-message.dto';
import { QueryChatsDto } from './dto/query-chats.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@Controller('stylist')
@UseGuards(JwtAuthGuard)
export class StylistController {
  constructor(private stylistService: StylistService) {}

  /**
   * GET /api/stylist/limits
   * Get user's remaining daily message limit
   */
  @Get('limits')
  async getMessageLimits(@CurrentUser() user: CurrentUserPayload) {
    const limits = await this.stylistService.getDailyMessageLimitStatus(user.id);

    return {
      data: {
        dailyLimit: limits.dailyLimit,
        usedToday: limits.usedToday,
        remainingToday: limits.remainingToday,
        resetAt: limits.resetAt.toISOString(),
      },
    };
  }

  /**
   * POST /api/stylist/chat
   * Send a message to the AI stylist (creates or continues a chat session)
   */
  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async sendMessage(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: SendMessageDto,
  ) {
    const result = await this.stylistService.sendMessage(user.id, dto);

    return {
      message: 'Styling advice generated',
      chatId: result.chatId,
      response: result.response,
    };
  }

  /**
   * GET /api/stylist/chats
   * List user's chat sessions (paginated)
   */
  @Get('chats')
  async getUserChats(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryChatsDto,
  ) {
    return this.stylistService.getUserChats(user.id, query);
  }

  /**
   * GET /api/stylist/chats/:id
   * Get full chat history for a session
   */
  @Get('chats/:id')
  async getChatMessages(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stylistService.getChatMessages(user.id, id);
  }

  /**
   * DELETE /api/stylist/chats/:id
   * Delete a chat session
   */
  @Delete('chats/:id')
  @HttpCode(HttpStatus.OK)
  async deleteChat(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.stylistService.deleteChat(user.id, id);

    return {
      message: 'Chat session deleted successfully',
    };
  }
}
