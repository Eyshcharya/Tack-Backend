// src/stitches/dto/query-stitches.dto.ts
import {
  IsOptional,
  IsString,
  IsBoolean,
  IsEnum,
  IsInt,
  IsArray,
  IsUUID,
  Min,
  Max,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../constants/stitch.constants';

export enum SortBy {
  CREATED_AT = 'createdAt',
  UPVOTE_COUNT = 'upvoteCount',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class QueryStitchesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number = DEFAULT_PAGE_SIZE;

  @IsOptional()
  @IsString()
  authorId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value.split(',').map((id: string) => id.trim());
    }
    return value;
  })
  tagIds?: string[];

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  includeDrafts?: boolean = false;

  @IsOptional()
  @IsEnum(SortBy)
  sortBy?: SortBy = SortBy.CREATED_AT;

  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;
}
