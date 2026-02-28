// src/stitches/dto/update-stitch.dto.ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateStitchDto } from './create-stitch.dto';

export class UpdateStitchDto extends PartialType(CreateStitchDto) {}
