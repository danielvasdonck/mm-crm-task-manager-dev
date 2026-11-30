import { DocumentKind, DocumentSlot } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateDocumentDto {
  @IsEnum(DocumentSlot)
  slot: DocumentSlot;

  @IsOptional()
  @IsEnum(DocumentKind)
  kind?: DocumentKind;

  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title: string;

  @IsOptional()
  @IsString()
  contentMarkdown?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  mergeKey?: string;
}
