// src/comments/dto/query-comments.dto.ts
import { IsOptional, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import {
  DEFAULT_COMMENTS_PAGE_SIZE,
  MAX_COMMENTS_PAGE_SIZE,
} from '../constants/comment.constants';

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class QueryCommentsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_COMMENTS_PAGE_SIZE)
  limit?: number = DEFAULT_COMMENTS_PAGE_SIZE;

  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;
}
