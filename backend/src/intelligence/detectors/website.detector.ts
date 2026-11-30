import { Injectable } from '@nestjs/common';
import { BusinessEventCategory, BusinessEventType } from '@prisma/client';
import { WebsiteFetchService } from '../../ai/website-fetch.service';
import type { DetectedEventCandidate } from '../types';
import { contentHash } from '../utils/hash';
import { makeDedupeKey } from '../utils/dedupe';

function normalizeBase(url: string): string {
  const withProto = url.includes('://') ? url : `https://${url}`;
  return withProto.replace(/\/$/, '');
}

@Injectable()
export class WebsiteDetector {
  constructor(private readonly websites: WebsiteFetchService) {}

  async detect(params: {
    website: string | null | undefined;
    previousHash: string | null | undefined;
    watchUrls?: string[];
  }): Promise<{
    candidates: DetectedEventCandidate[];
    newHash: string | null;
  }> {
    if (!params.website?.trim()) {
      return { candidates: [], newHash: params.previousHash ?? null };
    }

    const base = normalizeBase(params.website);
    const paths = params.watchUrls?.length
      ? params.watchUrls
      : ['/', '/pricing', '/services', '/product'];

    const chunks: { path: string; text: string }[] = [];
    for (const path of paths) {
      const url = path.startsWith('http')
        ? path
        : `${base}${path === '/' ? '' : path}`;
      const text = await this.websites.fetchText(url);
      if (text) chunks.push({ path, text });
    }

    if (!chunks.length) {
      return { candidates: [], newHash: params.previousHash ?? null };
    }

    const combined = chunks.map((c) => `## ${c.path}\n${c.text}`).join('\n\n');
    const newHash = contentHash(combined);

    if (params.previousHash && params.previousHash === newHash) {
      return { candidates: [], newHash };
    }

    // First scan: snapshot only, no alert
    if (!params.previousHash) {
      return { candidates: [], newHash };
    }

    const pricing = chunks.find((c) => /pricing/i.test(c.path));
    const pricingChanged =
      pricing &&
      /enterprise|plan|price|pricing|tier|subscription/i.test(pricing.text);

    const type = pricingChanged
      ? BusinessEventType.PRICING_CHANGED
      : BusinessEventType.WEBSITE_CHANGED;

    const candidate: DetectedEventCandidate = {
      category: BusinessEventCategory.DIGITAL_PRESENCE,
      type,
      title: pricingChanged
        ? 'Pricing / commercial pages updated'
        : 'Website content changed',
      summary: pricingChanged
        ? 'Monitored pricing/services pages differ from the last snapshot.'
        : 'Monitored pages differ from the last snapshot.',
      sourceUrl: base,
      evidence: {
        previousHash: params.previousHash,
        newHash,
        paths: chunks.map((c) => c.path),
        excerpt: combined.slice(0, 2500),
      },
      detectionConfidence: 0.9,
      dedupeKey: makeDedupeKey({
        type,
        contentHash: newHash,
      }),
    };

    return { candidates: [candidate], newHash };
  }
}
