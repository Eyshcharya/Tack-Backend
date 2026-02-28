import { IsString, IsOptional, MaxLength } from 'class-validator';

export class GetStylingSuggestionDto {
  @IsString()
  @MaxLength(200)
  occasion: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  preferences?: string;
}
