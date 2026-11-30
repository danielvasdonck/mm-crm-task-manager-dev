import { IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateDiscoveryAnalysisDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100000)
  contentMarkdown: string;
}
