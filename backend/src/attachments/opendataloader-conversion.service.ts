import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { convert } from '@opendataloader/pdf';

@Injectable()
export class OpenDataLoaderConversionService {
  private readonly logger = new Logger(OpenDataLoaderConversionService.name);

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    const flag = this.config.get<string>('OPENDATALOADER_PDF')?.trim().toLowerCase();
    return flag === 'true' || flag === '1';
  }

  supportsMimeType(mimeType: string): boolean {
    return mimeType === 'application/pdf';
  }

  async convertPdfToMarkdown(filePath: string): Promise<string | null> {
    if (!this.isEnabled() || !this.supportsMimeType('application/pdf')) {
      return null;
    }

    const hybrid = this.config.get<string>('OPENDATALOADER_HYBRID')?.trim();
    const hybridUrl = this.config.get<string>('OPENDATALOADER_HYBRID_URL')?.trim();

    try {
      const markdown = await convert(filePath, {
        format: 'markdown',
        toStdout: true,
        quiet: true,
        ...(hybrid && hybrid !== 'off' ? { hybrid, hybridUrl } : {}),
      });

      const trimmed = markdown?.trim();
      return trimmed || null;
    } catch (err) {
      this.logger.warn(
        `OpenDataLoader PDF conversion failed: ${err instanceof Error ? err.message : err}`,
      );
      return null;
    }
  }
}
