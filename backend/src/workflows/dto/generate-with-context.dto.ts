import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateWithContextDto {
  @IsOptional()
  @IsString()
  @MaxLength(16000)
  additionalContext?: string;
}
