// src/comments/dto/create-comment.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { MAX_COMMENT_LENGTH } from '../constants/comment.constants';

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_COMMENT_LENGTH)
  @Transform(({ value }) => value?.trim())
  content: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}
