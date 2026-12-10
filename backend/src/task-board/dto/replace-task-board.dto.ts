import { IsArray, IsInt, IsOptional, Min } from 'class-validator';

export class ReplaceTaskBoardDto {
  @IsArray()
  lists: unknown[];

  @IsOptional()
  @IsArray()
  groups?: unknown[];

  @IsInt()
  @Min(0)
  revision: number;
}
