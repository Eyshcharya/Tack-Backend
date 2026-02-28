// src/admin/dto/ban-stitch.dto.ts
import { IsString, IsNotEmpty, IsUUID, MaxLength } from 'class-validator';

export class BanStitchDto {
  @IsUUID()
  @IsNotEmpty()
  stitchId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason: string;
}
