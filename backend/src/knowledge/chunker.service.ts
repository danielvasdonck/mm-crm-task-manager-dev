import { Injectable } from '@nestjs/common';
import type { TextChunk } from './types';

/** ~4 chars per token heuristic (English / markdown). */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

type ChunkOpts = {
  /** Target chunk size in tokens (default ~450 → mid of 300–600). */
  targetTokens?: number;
  /** Soft max before forced split (default 600). */
  maxTokens?: number;
  /** Min tokens before merging with next block (default 80). */
  minTokens?: number;
  /** Overlap ratio when force-splitting oversized leaves (default 0.15). */
  overlapRatio?: number;
};

type Section = {
  headingPath: string[];
  sectionTitle: string | null;
  body: string;
};

@Injectable()
export class ChunkerService {
  /**
   * Structure-aware recursive chunking for markdown / plain text:
   * headings → paragraphs / tables / code fences → size with overlap.
   */
  chunk(text: string, opts?: ChunkOpts): TextChunk[] {
    const targetTokens = opts?.targetTokens ?? 450;
    const maxTokens = opts?.maxTokens ?? 600;
    const minTokens = opts?.minTokens ?? 80;
    const overlapRatio = opts?.overlapRatio ?? 0.15;

    const cleaned = text.replace(/\r\n/g, '\n').trim();
    if (!cleaned) return [];

    const sections = this.splitByHeadings(cleaned);
    const out: TextChunk[] = [];

    for (const section of sections) {
      const blocks = this.splitIntoBlocks(section.body);
      const packed = this.packBlocks(
        blocks,
        section,
        targetTokens,
        maxTokens,
        minTokens,
      );

      for (const piece of packed) {
        if (estimateTokens(piece) <= maxTokens) {
          out.push(this.toChunk(piece, section));
          continue;
        }
        for (const leaf of this.splitOversized(
          piece,
          maxTokens,
          overlapRatio,
        )) {
          out.push(this.toChunk(leaf, section));
        }
      }
    }

    return out.filter((c) => c.text.trim().length > 0);
  }

  private toChunk(text: string, section: Section): TextChunk {
    return {
      text: text.trim(),
      sectionTitle: section.sectionTitle,
      headingPath: section.headingPath,
      tokenEstimate: estimateTokens(text),
    };
  }

  /** Split on AT1–#6 headings; keep path stack. */
  private splitByHeadings(text: string): Section[] {
    const lines = text.split('\n');
    const sections: Section[] = [];
    const path: { level: number; title: string }[] = [];
    let buf: string[] = [];
    let started = false;

    const flush = () => {
      const body = buf.join('\n').trim();
      buf = [];
      if (!body && !started) return;
      const headingPath = path.map((p) => p.title);
      sections.push({
        headingPath,
        sectionTitle: headingPath[headingPath.length - 1] ?? null,
        body: body || (headingPath.length ? '' : text),
      });
    };

    for (const line of lines) {
      const m = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
      if (m) {
        flush();
        started = true;
        const level = m[1].length;
        const title = m[2].trim();
        while (path.length && path[path.length - 1].level >= level) {
          path.pop();
        }
        path.push({ level, title });
        continue;
      }
      buf.push(line);
    }
    flush();

    if (!sections.length) {
      return [
        { headingPath: [], sectionTitle: null, body: text },
      ];
    }

    // Drop empty heading-only shells with no body when another section follows
    return sections.filter((s) => s.body.trim().length > 0);
  }

  /**
   * Split body into semantic blocks: fenced code, markdown tables, paragraphs.
   */
  private splitIntoBlocks(body: string): string[] {
    const lines = body.split('\n');
    const blocks: string[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Fenced code
      if (/^```/.test(line)) {
        const fence = [line];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i])) {
          fence.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) fence.push(lines[i]);
        i += 1;
        blocks.push(fence.join('\n'));
        continue;
      }

      // Markdown table (contiguous | rows, optional separator)
      if (/^\s*\|/.test(line)) {
        const table = [line];
        i += 1;
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          table.push(lines[i]);
          i += 1;
        }
        blocks.push(table.join('\n'));
        continue;
      }

      // Blank line → paragraph boundary
      if (!line.trim()) {
        i += 1;
        continue;
      }

      // List / normal paragraph until blank
      const para = [line];
      i += 1;
      while (i < lines.length && lines[i].trim()) {
        // Don't swallow a heading mid-paragraph (shouldn't happen post split)
        if (/^#{1,6}\s+/.test(lines[i])) break;
        if (/^```/.test(lines[i])) break;
        if (/^\s*\|/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i])) break;
        para.push(lines[i]);
        i += 1;
      }
      blocks.push(para.join('\n'));
    }

    return blocks.filter((b) => b.trim().length > 0);
  }

  /** Greedy pack blocks under targetTokens; start new chunk if adding would exceed max. */
  private packBlocks(
    blocks: string[],
    section: Section,
    targetTokens: number,
    maxTokens: number,
    minTokens: number,
  ): string[] {
    if (!blocks.length) {
      return section.sectionTitle ? [`## ${section.sectionTitle}`] : [];
    }

    const prefix =
      section.headingPath.length > 0
        ? `Section: ${section.headingPath.join(' > ')}\n\n`
        : '';

    const packed: string[] = [];
    let current = '';

    const pushCurrent = () => {
      const t = current.trim();
      if (t) packed.push(t);
      current = '';
    };

    for (const block of blocks) {
      const candidate = current
        ? `${current}\n\n${block}`
        : `${prefix}${block}`;
      const tokens = estimateTokens(candidate);

      if (!current) {
        current = candidate;
        if (tokens >= maxTokens) {
          pushCurrent();
        }
        continue;
      }

      if (tokens <= targetTokens) {
        current = candidate;
        continue;
      }

      if (tokens <= maxTokens && estimateTokens(current) < minTokens) {
        // Prefer merging tiny leftovers
        current = candidate;
        continue;
      }

      pushCurrent();
      current = `${prefix}${block}`;
      if (estimateTokens(current) >= maxTokens) {
        pushCurrent();
      }
    }
    pushCurrent();
    return packed;
  }

  /** Sentence-ish then windowed split with overlap for oversized leaves. */
  private splitOversized(
    text: string,
    maxTokens: number,
    overlapRatio: number,
  ): string[] {
    const maxChars = maxTokens * 4;
    const overlapChars = Math.floor(maxChars * overlapRatio);

    // Prefer sentence boundaries
    const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z#\-*|]|"|')/).filter(Boolean);
    if (sentences.length > 1) {
      const parts: string[] = [];
      let buf = '';
      for (const s of sentences) {
        const next = buf ? `${buf} ${s}` : s;
        if (estimateTokens(next) <= maxTokens) {
          buf = next;
        } else {
          if (buf) parts.push(buf);
          if (estimateTokens(s) <= maxTokens) {
            buf = s;
          } else {
            parts.push(...this.windowSplit(s, maxChars, overlapChars));
            buf = '';
          }
        }
      }
      if (buf) parts.push(buf);
      return parts;
    }

    return this.windowSplit(text, maxChars, overlapChars);
  }

  private windowSplit(
    text: string,
    size: number,
    overlap: number,
  ): string[] {
    if (text.length <= size) return [text];
    const chunks: string[] = [];
    let i = 0;
    while (i < text.length) {
      const end = Math.min(i + size, text.length);
      chunks.push(text.slice(i, end));
      if (end >= text.length) break;
      i = Math.max(end - overlap, i + 1);
    }
    return chunks;
  }
}
