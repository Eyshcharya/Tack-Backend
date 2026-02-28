import {
  Controller,
  Get,
  Patch,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationQueryDto } from './dto/notification-query.dto';
import { MarkReadDto } from './dto/mark-read.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get()
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: NotificationQueryDto,
  ) {
    return this.notificationsService.findAll(user.id, query);
  }

  @Patch('read')
  async markAsRead(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: MarkReadDto,
  ) {
    const result = await this.notificationsService.markAsRead(
      user.id,
      dto.notificationIds,
    );

    return {
      message: 'Notifications marked as read',
      ...result,
    };
  }

  @Patch('read-all')
  async markAllAsRead(@CurrentUser() user: CurrentUserPayload) {
    const result = await this.notificationsService.markAllAsRead(user.id);

    return {
      message: 'All notifications marked as read',
      ...result,
    };
  }
}