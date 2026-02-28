import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from '../../stitches/constants/stitch.constants';

export enum UserStitchesSortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class QueryUserStitchesDto {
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
  @IsEnum(UserStitchesSortOrder)
  sortOrder?: UserStitchesSortOrder = UserStitchesSortOrder.DESC;

  @IsOptional()
  @IsIn(['with_images', 'without_images'])
  images?: 'with_images' | 'without_images';
}
