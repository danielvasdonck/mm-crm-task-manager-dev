import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class PreviewResearchContextDto {
  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  fetchWebsite?: boolean;
}
