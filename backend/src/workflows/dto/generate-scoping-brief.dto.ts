import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateScopingBriefDto {
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  teamNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;
}
