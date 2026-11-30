import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateAdminPackDto {
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  teamNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;
}
