// src/reactions/dto/toggle-reaction.dto.ts
import { IsEnum } from 'class-validator';
import { ReactionType } from '@prisma/client';

export class ToggleStitchReactionDto {
  @IsEnum(ReactionType)
  type: ReactionType;
}
