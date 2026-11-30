import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawn } from 'child_process';
import * as path from 'path';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const CONVERT_SCRIPT = `
from markitdown import MarkItDown
import sys
result = MarkItDown(enable_plugins=False).convert(sys.argv[1])
sys.stdout.write(result.text_content or "")
`.trim();

@Injectable()
export class MarkitdownConversionService {
  private readonly logger = new Logger(MarkitdownConversionService.name);

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    const flag = this.config
      .get<string>('MARKITDOWN_DOCX')
      ?.trim()
      .toLowerCase();
    return flag === 'true' || flag === '1';
  }

  supportsMimeType(mimeType: string): boolean {
    return mimeType === DOCX_MIME || mimeType === XLSX_MIME;
  }

  async convertDocxToMarkdown(
    filePath: string,
    mimeType: string,
  ): Promise<string | null> {
    if (!this.isEnabled() || !this.supportsMimeType(mimeType)) {
      return null;
    }

    const absolutePath = path.resolve(filePath);
    const python =
      this.config.get<string>('MARKITDOWN_PYTHON')?.trim() || 'python3';

    try {
      const markdown = await this.runPythonConversion(python, absolutePath);
      return markdown?.trim() || null;
    } catch (err) {
      this.logger.warn(
        `MarkItDown DOCX conversion failed: ${err instanceof Error ? err.message : err}`,
      );
      return null;
    }
  }

  private runPythonConversion(
    python: string,
    filePath: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const proc = spawn(python, ['-c', CONVERT_SCRIPT, filePath], {
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf-8');
      });
      proc.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf-8');
      });

      const timeoutMs = 120_000;
      const timer = setTimeout(() => {
        proc.kill('SIGTERM');
        reject(new Error(`MarkItDown timed out after ${timeoutMs / 1000}s`));
      }, timeoutMs);

      proc.on('error', (err) => {
        clearTimeout(timer);
        if ('code' in err && err.code === 'ENOENT') {
          reject(
            new Error(
              `'${python}' not found. Install Python 3.10+ and run: pip install 'markitdown[docx]'`,
            ),
          );
        } else {
          reject(err);
        }
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(
            new Error(stderr.trim() || `MarkItDown exited with code ${code}`),
          );
        }
      });
    });
  }
}
