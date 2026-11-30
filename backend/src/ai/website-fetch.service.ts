import { Injectable, Logger } from '@nestjs/common';

const MAX_CHARS = 24_000;
const TIMEOUT_MS = 15_000;

@Injectable()
export class WebsiteFetchService {
  private readonly logger = new Logger(WebsiteFetchService.name);

  async fetchText(url: string): Promise<string | null> {
    const normalized = url.trim();
    if (!normalized) return null;

    try {
      const res = await fetch(normalized, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          'User-Agent': 'MindMelt-CRM-Research/1.0',
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'follow',
      });

      if (!res.ok) {
        this.logger.warn(`Website fetch ${res.status} for ${normalized}`);
        return null;
      }

      const contentType = res.headers.get('content-type') ?? '';
      if (
        contentType &&
        !contentType.includes('text/html') &&
        !contentType.includes('text/plain') &&
        !contentType.includes('application/xhtml')
      ) {
        this.logger.warn(
          `Website fetch skipped non-HTML content-type "${contentType}" for ${normalized}`,
        );
        return null;
      }

      const html = await res.text();
      const text = stripHtml(html).slice(0, MAX_CHARS);
      return text.trim() || null;
    } catch (err) {
      this.logger.warn(`Website fetch failed for ${normalized}: ${err}`);
      return null;
    }
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
