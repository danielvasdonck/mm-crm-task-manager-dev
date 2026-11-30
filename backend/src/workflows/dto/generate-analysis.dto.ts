import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateAnalysisDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  meetingTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100_000)
  meetingSummary?: string;

  @IsOptional()
  @IsString()
  meetingDocumentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;
}
