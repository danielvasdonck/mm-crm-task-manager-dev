import { IsBoolean } from 'class-validator';

export class UpdateAttachmentDto {
  @IsBoolean()
  includeInAi: boolean;
}