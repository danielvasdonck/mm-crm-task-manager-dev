import { IsOptional, IsString, MaxLength } from 'class-validator';

export class PreviewProposalContextDto {
  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  scopeNotes?: string;
}
