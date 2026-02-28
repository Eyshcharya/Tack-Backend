// src/stitches/dto/create-stitch.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsArray,
  IsOptional,
  IsBoolean,
  IsUrl,
  IsUUID,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  MAX_CONTENT_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_TAGS,
  MAX_STITCH_IMAGES,
} from '../constants/stitch.constants';

export class CreateStitchDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_TITLE_LENGTH)
  @Transform(({ value }) => value?.trim())
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_CONTENT_LENGTH)
  @Transform(({ value }) => value?.trim())
  content: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_STITCH_IMAGES)
  @IsUrl({}, { each: true })
  @Transform(({ value }) => {
    // Handle JSON string from form data
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
    return value;
  })
  imageUrls?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_TAGS)
  @IsUUID('4', { each: true })
  @Transform(({ value }) => {
    // Handle JSON string from form data
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
    return value;
  })
  tagIds?: string[];

  @IsOptional()
  @Transform(({ obj }) => {
    // Access raw value from plain object before enableImplicitConversion transforms it
    // This fixes the issue where Boolean("false") becomes true
    const value = obj.isDraft;
    if (value === true || value === 'true' || value === '1') return true;
    // Everything else (false, 'false', '0', undefined, null, '') is false
    return false;
  })
  @IsBoolean()
  isDraft?: boolean;
}
