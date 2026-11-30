import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ResearchRiskLevel } from '@prisma/client';

export class UpdateResearchBriefDto {
  @IsOptional()
  @IsString()
  rawMarkdown?: string;

  @IsOptional()
  @IsString()
  companySummary?: string;

  @IsOptional()
  @IsString()
  services?: string;

  @IsOptional()
  @IsString()
  competitors?: string;

  @IsOptional()
  @IsString()
  opportunities?: string;

  @IsOptional()
  @IsString()
  risks?: string;

  @IsOptional()
  @IsString()
  riskSummary?: string;

  @IsOptional()
  @IsEnum(ResearchRiskLevel)
  riskLevel?: ResearchRiskLevel;

  @IsOptional()
  @IsString()
  recommendedQuestions?: string;
}
