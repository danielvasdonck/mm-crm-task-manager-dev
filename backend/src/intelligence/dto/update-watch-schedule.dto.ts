import { WatchCadence } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateWatchScheduleDto {
  @IsEnum(WatchCadence)
  cadence!: WatchCadence;

  @IsInt()
  @Min(0)
  @Max(23)
  scheduleHour!: number;

  @IsInt()
  @Min(0)
  @Max(59)
  scheduleMinute!: number;

  /** ISO weekday 1=Mon … 7=Sun; required when cadence is WEEKLY */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  scheduleWeekday?: number;

  @IsOptional()
  @IsString()
  timezone?: string;
}
