import { Injectable } from '@nestjs/common';
import * as fs from 'fs/promises';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { classifyExtraction, ExtractionResult } from './extraction.types';
import { MarkitdownConversionService } from './markitdown-conversion.service';
import { OpenDataLoaderConversionService } from './opendataloader-conversion.service';
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
@Injectable()
export class TextExtractionService {
  constructor(
    private readonly openDataLoader: OpenDataLoaderConversionService,
    private readonly markitdown: MarkitdownConversionService,
  ) {}
  async extractFromFile(
    mimeType: string,
    filePath: string,
  ): Promise<ExtractionResult> {
    if (mimeType === 'application/pdf') {
      const markdown = await this.openDataLoader.convertPdfToMarkdown(filePath);
      if (markdown) return classifyExtraction(markdown, 'opendataloader');
    }
    if (mimeType === DOCX_MIME || mimeType === XLSX_MIME) {
      const markdown = await this.markitdown.convertDocxToMarkdown(
        filePath,
        mimeType,
      );
      if (markdown) return classifyExtraction(markdown, 'markitdown');
    }
    const buffer = await fs.readFile(filePath);
    return this.extractFromBuffer(mimeType, buffer);
  }
  async extractFromBuffer(
    mimeType: string,
    buffer: Buffer,
  ): Promise<ExtractionResult> {
    if (mimeType === 'application/pdf') {
      const text = await this.extractPdf(buffer);
      return classifyExtraction(text, 'pdf-parse');
    }
    if (mimeType === DOCX_MIME) {
      const result = await mammoth.extractRawText({ buffer });
      return classifyExtraction(result.value?.trim() || null, 'mammoth');
    }
    if (mimeType.startsWith('text/')) {
      const text = buffer.toString('utf-8').trim() || null;
      return classifyExtraction(text, 'text');
    }
    return classifyExtraction(null, 'none');
  }

  private async extractPdf(buffer: Buffer): Promise<string | null> {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return result.text?.trim() || null;
    } finally {
      await parser.destroy();
    }
  }
}
