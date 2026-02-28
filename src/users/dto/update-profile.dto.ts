// src/users/dto/update-profile.dto.ts
import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  IsArray,
  ArrayMaxSize,
  IsIn,
  IsInt,
  Min,
  Max,
  Matches,
  Length,
  IsUrl,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  FASHION_INTERESTS,
  BODY_TYPES,
  HAIR_TYPES,
  MAX_FASHION_INTERESTS,
  HEIGHT_MIN,
  HEIGHT_MAX,
} from '../constants/profile.constants';

export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  @MaxLength(50, { message: 'Display name cannot exceed 50 characters' })
  @Transform(({ value }) => value?.trim())
  displayName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500, { message: 'Bio cannot exceed 500 characters' })
  @Transform(({ value }) => value?.trim())
  bio?: string;

  @IsString()
  @IsOptional()
  avatarUrl?: string;

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(MAX_FASHION_INTERESTS, {
    message: `Cannot select more than ${MAX_FASHION_INTERESTS} fashion interests`,
  })
  @IsIn(FASHION_INTERESTS as unknown as string[], { each: true })
  @Transform(({ value }) =>
    Array.isArray(value) ? [...new Set(value)] : value,
  )
  fashionInterests?: string[];

  @IsInt()
  @IsOptional()
  @Min(HEIGHT_MIN, { message: `Height must be at least ${HEIGHT_MIN} cm` })
  @Max(HEIGHT_MAX, { message: `Height must be at most ${HEIGHT_MAX} cm` })
  height?: number;

  @IsString()
  @IsOptional()
  @IsIn(BODY_TYPES as unknown as string[])
  bodyType?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20, { message: 'Weight cannot exceed 20 characters' })
  @Transform(({ value }) => value?.trim())
  weight?: string;

  @IsString()
  @IsOptional()
  @IsIn(HAIR_TYPES as unknown as string[], {
    message: 'Hair type must be one of: straight, curly, wavy',
  })
  hairType?: string;

  @IsString()
  @IsOptional()
  @Length(6, 6, { message: 'Hair color must be exactly 6 characters' })
  @Matches(/^[0-9A-Fa-f]{6}$/, {
    message: 'Hair color must be a valid 6-character hex color',
  })
  @Transform(({ value }) => value?.toUpperCase().trim())
  hairColor?: string;

  @IsString()
  @IsOptional()
  @IsUrl({}, { message: 'existingFaceImageUrl must be a valid URL' })
  existingFaceImageUrl?: string;

  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  facialConsent?: boolean;
}
