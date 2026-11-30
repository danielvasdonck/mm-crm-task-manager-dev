import {
  AssignedTaskEntityType,
  AssignedTaskPriority,
  AssignedTaskType,
} from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateAssignedTaskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsEnum(AssignedTaskType)
  type?: AssignedTaskType;

  @IsOptional()
  @IsEnum(AssignedTaskPriority)
  priority?: AssignedTaskPriority;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsString()
  assigneeId: string;

  @IsEnum(AssignedTaskEntityType)
  entityType: AssignedTaskEntityType;

  @IsOptional()
  @IsString()
  leadId?: string;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  meetingId?: string;

  @IsOptional()
  @IsString()
  dealId?: string;
}
