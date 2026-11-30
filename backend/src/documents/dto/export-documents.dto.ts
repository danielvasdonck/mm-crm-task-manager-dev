import { IsIn, IsOptional } from 'class-validator';

export class ExportDocumentsDto {
  @IsIn(['pdf', 'docx'])
  format: 'pdf' | 'docx';

  @IsOptional()
  @IsIn(['zip', 'combined'])
  bundle?: 'zip' | 'combined';
}
