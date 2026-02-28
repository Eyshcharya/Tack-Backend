// src/support/support.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { SupportService } from './support.service';
import { CreateInquiryDto } from './dto/create-inquiry.dto';
import { QueryInquiriesDto } from './dto/query-inquiries.dto';
import { UpdateInquiryDto } from './dto/update-inquiry.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@Controller('support')
export class SupportController {
  constructor(private supportService: SupportService) {}

  /**
   * POST /api/support
   * Submit a support inquiry
   * Auth required (any user)
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() createInquiryDto: CreateInquiryDto,
  ) {
    const inquiry = await this.supportService.create(
      user.id,
      createInquiryDto,
    );

    return {
      message: 'Support inquiry submitted successfully',
      inquiry,
    };
  }

  /**
   * GET /api/support/me
   * Get current user's inquiries
   * Auth required (any user)
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async findByUser(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryInquiriesDto,
  ) {
    return this.supportService.findByUser(user.id, query);
  }

  /**
   * GET /api/support
   * List all inquiries with pagination and filters
   * Admin only
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async findAll(@Query() query: QueryInquiriesDto) {
    return this.supportService.findAll(query);
  }

  /**
   * GET /api/support/:id
   * Get a single inquiry by ID
   * User can see own, admin can see any
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async findOne(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    const inquiry = await this.supportService.findOne(id);

    if (inquiry.userId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException('Not authorized to view this inquiry');
    }

    return inquiry;
  }

  /**
   * PATCH /api/support/:id
   * Update inquiry status and admin notes
   * Admin only
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async update(
    @Param('id') id: string,
    @Body() updateInquiryDto: UpdateInquiryDto,
  ) {
    const inquiry = await this.supportService.update(id, updateInquiryDto);

    return {
      message: 'Support inquiry updated successfully',
      inquiry,
    };
  }
}
