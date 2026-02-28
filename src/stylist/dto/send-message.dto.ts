// src/stylist/dto/send-message.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

class StylingContextDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  occasion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  preferences?: string;
}

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  message: string;

  @IsOptional()
  @IsUUID()
  chatId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => StylingContextDto)
  context?: StylingContextDto;
}
