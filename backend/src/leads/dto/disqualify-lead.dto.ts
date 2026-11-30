import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class DisqualifyLeadDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  /** Mind-melt: LOST = real opportunity died; SPAM = fraudulent inbound */
  @IsOptional()
  @IsIn(['lost', 'spam'])
  outcome?: 'lost' | 'spam';
}
