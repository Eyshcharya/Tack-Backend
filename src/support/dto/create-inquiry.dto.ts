// src/support/dto/create-inquiry.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export enum InquiryCategory {
  GENERAL = 'GENERAL',
  BUG = 'BUG',
  FEATURE = 'FEATURE',
  ACCOUNT = 'ACCOUNT',
  OTHER = 'OTHER',
}

export class CreateInquiryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  subject: string;

  @IsEnum(InquiryCategory)
  @IsNotEmpty()
  category: InquiryCategory;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  @Transform(({ value }) => value?.trim())
  message: string;
}
