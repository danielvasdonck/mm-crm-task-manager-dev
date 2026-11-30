import { LeadMemberRole } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class AddLeadMemberDto {
  @IsString()
  userId: string;

  @IsOptional()
  @IsEnum(LeadMemberRole)
  role?: LeadMemberRole;
}
