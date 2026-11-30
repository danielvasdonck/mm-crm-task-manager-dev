import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService } from './embeddings.service';
import { QdrantService } from './qdrant.service';
import type { ChatCitation, ChatResult, IndexedPointPayload } from './types';

const SYSTEM = `You are Mind Melt's client knowledge assistant.
  Answer ONLY using the provided context chunks.
  If the answer is not in the context, say you don't have that information.
  Be direct. Cite sources by title and section in brackets like [Proposal draft — Pricing].
  No em dashes. No invented facts.
  When sections are labeled, prefer the most specific section for your citation.`;

const INITIAL_HITS = 6;
const MAX_CONTEXT_CHUNKS = 12;
const SIBLING_RADIUS = 1;
const HISTORY_LIMIT = 12;

@Injectable()
export class KnowledgeChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
    private readonly qdrant: QdrantService,
    private readonly ai: AiService,
  ) {}

  // ── Threads ──────────────────────────────────────────────

  async listThreads(clientId: string, userId: string) {
    return this.prisma.knowledgeChatThread.findMany({
      where: { clientId, userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    });
  }

  async createThread(clientId: string, userId: string) {
    return this.prisma.knowledgeChatThread.create({
      data: { clientId, userId, title: null },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async getThread(clientId: string, userId: string, threadId: string) {
    const thread = await this.prisma.knowledgeChatThread.findFirst({
      where: { id: threadId, clientId, userId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!thread) throw new NotFoundException('Thread not found');
    return thread;
  }

  async deleteThread(clientId: string, userId: string, threadId: string) {
    const thread = await this.prisma.knowledgeChatThread.findFirst({
      where: { id: threadId, clientId, userId },
      select: { id: true },
    });
    if (!thread) throw new NotFoundException('Thread not found');
    await this.prisma.knowledgeChatThread.delete({ where: { id: threadId } });
    return { ok: true };
  }

  async sendMessage(
    clientId: string,
    userId: string,
    threadId: string,
    message: string,
  ): Promise<{
    thread: { id: string; title: string | null; updatedAt: Date };
    userMessage: {
      id: string;
      role: string;
      content: string;
      citations: null;
      createdAt: Date;
    };
    assistantMessage: {
      id: string;
      role: string;
      content: string;
      citations: ChatCitation[];
      createdAt: Date;
    };
  }> {
    const trimmed = message.trim();
    if (!trimmed) throw new ForbiddenException('Message required');

    const thread = await this.prisma.knowledgeChatThread.findFirst({
      where: { id: threadId, clientId, userId },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: HISTORY_LIMIT,
          select: { role: true, content: true },
        },
      },
    });
    if (!thread) throw new NotFoundException('Thread not found');

    const history = [...thread.messages]
      .reverse()
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

    const result = await this.chat(clientId, trimmed, history);

    const title =
      thread.title ??
      (trimmed.length > 60 ? `${trimmed.slice(0, 57)}…` : trimmed);

    const [userMessage, assistantMessage] = await this.prisma.$transaction([
      this.prisma.knowledgeChatMessage.create({
        data: {
          threadId,
          role: 'user',
          content: trimmed,
        },
      }),
      this.prisma.knowledgeChatMessage.create({
        data: {
          threadId,
          role: 'assistant',
          content: result.answer,
          citations: result.citations as unknown as Prisma.InputJsonValue,
        },
      }),
      this.prisma.knowledgeChatThread.update({
        where: { id: threadId },
        data: { title, updatedAt: new Date() },
      }),
    ]);

    return {
      thread: { id: threadId, title, updatedAt: new Date() },
      userMessage: {
        id: userMessage.id,
        role: userMessage.role,
        content: userMessage.content,
        citations: null,
        createdAt: userMessage.createdAt,
      },
      assistantMessage: {
        id: assistantMessage.id,
        role: assistantMessage.role,
        content: assistantMessage.content,
        citations: result.citations,
        createdAt: assistantMessage.createdAt,
      },
    };
  }

  // ── RAG (unchanged core) ─────────────────────────────────

  async chat(
    clientId: string,
    message: string,
    history?: { role: 'user' | 'assistant'; content: string }[],
  ): Promise<ChatResult> {
    const queryVector = await this.embeddings.embedQuery(message);
    const hits = await this.qdrant.search(clientId, queryVector, INITIAL_HITS);

    const byKey = new Map<
      string,
      { payload: IndexedPointPayload; score: number }
    >();

    for (const hit of hits) {
      const p = hit.payload as IndexedPointPayload | undefined;
      if (!p?.text) continue;
      const key = `${p.sourceId}:${p.chunkIndex}`;
      byKey.set(key, { payload: p, score: hit.score ?? 0 });

      try {
        const siblings = await this.qdrant.fetchSiblingChunks(
          clientId,
          p.sourceId,
          p.chunkIndex,
          SIBLING_RADIUS,
        );
        for (const sib of siblings) {
          const sKey = `${sib.sourceId}:${sib.chunkIndex}`;
          if (!byKey.has(sKey)) {
            byKey.set(sKey, {
              payload: sib,
              score: (hit.score ?? 0) * 0.85,
            });
          }
        }
      } catch {
        // ignore scroll failures on older collections
      }
    }

    const ranked = [...byKey.values()]
      .sort((a, b) => {
        if (a.payload.sourceId !== b.payload.sourceId) {
          return b.score - a.score;
        }
        return a.payload.chunkIndex - b.payload.chunkIndex;
      })
      .slice(0, MAX_CONTEXT_CHUNKS);

    const citationCandidates = [...byKey.values()].sort(
      (a, b) => b.score - a.score,
    );

    const citations: ChatCitation[] = [];
    const seenCite = new Set<string>();
    for (const { payload: p, score } of citationCandidates) {
      const citeKey = `${p.sourceId}:${p.sectionTitle ?? p.chunkIndex}`;
      if (seenCite.has(citeKey)) continue;
      seenCite.add(citeKey);
      citations.push({
        title: p.sectionTitle ? `${p.title} — ${p.sectionTitle}` : p.title,
        sourceType: p.sourceType,
        sourceId: p.sourceId,
        excerpt: p.text.slice(0, 400),
        score,
        sectionTitle: p.sectionTitle,
      });
      if (citations.length >= 8) break;
    }

    const grouped = new Map<string, IndexedPointPayload[]>();
    for (const { payload } of ranked) {
      const list = grouped.get(payload.sourceId) ?? [];
      list.push(payload);
      grouped.set(payload.sourceId, list);
    }

    const contextBlocks: string[] = [];
    for (const [, chunks] of grouped) {
      chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
      const head = chunks[0];
      const path =
        head.headingPath || head.sectionTitle
          ? ` · ${head.headingPath ?? head.sectionTitle}`
          : '';
      const body = chunks.map((c) => c.text).join('\n\n---\n\n');
      contextBlocks.push(
        `### ${head.title} (${head.sourceType})${path}\n${body}`,
      );
    }

    if (!contextBlocks.length) {
      return {
        answer:
          'No indexed knowledge for this client yet. Run Reindex on the Knowledge tab first.',
        citations: [],
      };
    }

    const historyText = (history ?? [])
      .slice(-6)
      .map((m) => `${m.role}: ${m.content}`)
      .join('\n');

    const prompt = `Client knowledge context (structure-aware chunks; related sections may be joined):
  ${contextBlocks.join('\n\n')}
  
  ${historyText ? `Recent chat:\n${historyText}\n` : ''}
  User question: ${message}
  
  Answer:`;

    const answer = await this.ai.generate(prompt, {
      system: SYSTEM,
      maxTokens: 2048,
    });

    return { answer, citations };
  }
}
