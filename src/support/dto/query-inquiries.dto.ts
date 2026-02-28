// src/support/dto/query-inquiries.dto.ts
import { IsOptional, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export enum InquiryStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

export enum InquiryCategory {
  GENERAL = 'GENERAL',
  BUG = 'BUG',
  FEATURE = 'FEATURE',
  ACCOUNT = 'ACCOUNT',
  OTHER = 'OTHER',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class QueryInquiriesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  @IsEnum(InquiryStatus)
  status?: InquiryStatus;

  @IsOptional()
  @IsEnum(InquiryCategory)
  category?: InquiryCategory;

  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;
}
