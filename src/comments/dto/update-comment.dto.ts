// src/comments/dto/update-comment.dto.ts
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { MAX_COMMENT_LENGTH } from '../constants/comment.constants';

export class UpdateCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_COMMENT_LENGTH)
  @Transform(({ value }) => value?.trim())
  content: string;
}
