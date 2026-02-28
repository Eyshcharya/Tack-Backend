import { IsArray, IsUUID, ArrayMinSize } from 'class-validator';

export class MarkReadDto {
  @IsArray()
  @IsUUID('4', { each: true })
  @ArrayMinSize(1)
  notificationIds: string[];
}