import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateReportingSummaryDto {
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  teamNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;
}
