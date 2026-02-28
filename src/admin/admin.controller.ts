// src/admin/admin.controller.ts
import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';
import { QueryInquiriesDto } from '../support/dto/query-inquiries.dto';
import { QueryReportsDto } from '../reports/dto/query-reports.dto';
import { BanStitchDto } from './dto/ban-stitch.dto';
import { BanUserDto } from './dto/ban-user.dto';
import { QueryBannableUsersDto } from './dto/query-bannable-users.dto';
import { QueryAllUsersDto } from './dto/query-all-users.dto';
import { QueryBannedStitchesDto } from './dto/query-banned-stitches.dto';
import { DateRangeQueryDto } from './dto/date-range-query.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(
    private adminService: AdminService,
    private analyticsService: AnalyticsService,
  ) {}

  /**
   * GET /api/admin/support-inquiries
   * List all support inquiries (paginated, filterable)
   */
  @Get('support-inquiries')
  async getSupportInquiries(@Query() query: QueryInquiriesDto) {
    return this.adminService.getSupportInquiries(query);
  }

  /**
   * GET /api/admin/reported-stitches
   * List all reported stitches (paginated, filterable)
   */
  @Get('reported-stitches')
  async getReportedStitches(@Query() query: QueryReportsDto) {
    return this.adminService.getReportedStitches(query);
  }

  /**
   * GET /api/admin/banned-stitches
   * List all banned stitches (paginated, searchable)
   */
  @Get('banned-stitches')
  async getBannedStitches(@Query() query: QueryBannedStitchesDto) {
    return this.adminService.getBannedStitches(query);
  }

  /**
   * GET /api/admin/stitches/:id
   * Get any stitch by ID (including banned ones)
   */
  @Get('stitches/:id')
  async getStitchById(@Param('id') id: string) {
    const stitch = await this.adminService.getStitchById(id);
    return { stitch };
  }

  /**
   * POST /api/admin/stitches/ban
   * Ban a stitch by ID with reason
   */
  @Post('stitches/ban')
  @HttpCode(HttpStatus.OK)
  async banStitch(
    @Body() dto: BanStitchDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const stitch = await this.adminService.banStitch(dto, user.id);
    return {
      message: 'Stitch banned successfully',
      stitch,
    };
  }

  /**
   * GET /api/admin/users
   * List all users (paginated, searchable, filterable by role)
   */
  @Get('users')
  async getAllUsers(@Query() query: QueryAllUsersDto) {
    return this.adminService.getAllUsers(query);
  }

  /**
   * GET /api/admin/bannable-users
   * List users eligible for banning (≥25 reports this month)
   */
  @Get('bannable-users')
  async getBannableUsers(@Query() query: QueryBannableUsersDto) {
    return this.adminService.getBannableUsers(query);
  }

  /**
   * POST /api/admin/users/ban
   * Ban a user by ID with reason and optional expiry
   */
  @Post('users/ban')
  @HttpCode(HttpStatus.OK)
  async banUser(
    @Body() dto: BanUserDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const bannedUser = await this.adminService.banUser(dto, user.id);
    return {
      message: 'User banned successfully',
      user: bannedUser,
    };
  }

  // =============================================
  // Analytics Endpoints
  // =============================================

  /**
   * GET /api/admin/analytics/overview
   * Platform-wide summary for a date range
   */
  @Get('analytics/overview')
  async getAnalyticsOverview(@Query() query: DateRangeQueryDto) {
    return this.analyticsService.getOverview(query);
  }

  /**
   * GET /api/admin/analytics/engagement
   * Engagement trends grouped by day
   */
  @Get('analytics/engagement')
  async getAnalyticsEngagement(@Query() query: DateRangeQueryDto) {
    return this.analyticsService.getEngagement(query);
  }

  /**
   * GET /api/admin/analytics/ai-usage
   * AI feature usage (stylist chat + facial analysis)
   */
  @Get('analytics/ai-usage')
  async getAnalyticsAiUsage(@Query() query: DateRangeQueryDto) {
    return this.analyticsService.getAiUsage(query);
  }

  /**
   * GET /api/admin/analytics/content
   * Content breakdown stats
   */
  @Get('analytics/content')
  async getAnalyticsContent(@Query() query: DateRangeQueryDto) {
    return this.analyticsService.getContent(query);
  }

  /**
   * GET /api/admin/analytics/moderation
   * Moderation workload stats
   */
  @Get('analytics/moderation')
  async getAnalyticsModeration(@Query() query: DateRangeQueryDto) {
    return this.analyticsService.getModeration(query);
  }
}
