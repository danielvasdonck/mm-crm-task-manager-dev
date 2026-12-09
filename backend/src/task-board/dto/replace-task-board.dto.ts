import { IsArray, IsInt, Min } from 'class-validator';

export class ReplaceTaskBoardDto {
  @IsArray()
  lists: unknown[];

  @IsInt()
  @Min(0)
  revision: number;
}
