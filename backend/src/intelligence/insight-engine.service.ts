import { Injectable } from '@nestjs/common';
import { OpportunityActionType } from '@prisma/client';
import { OpportunityInsightWorkflow } from '../ai/workflows/opportunity-insight.workflow';
import { catalogFor } from './action-catalog';
import type { DetectedEventCandidate, InsightDraft } from './types';

const ACTION_TYPES = new Set<string>(Object.values(OpportunityActionType));

@Injectable()
export class InsightEngineService {
  constructor(private readonly insightAi: OpportunityInsightWorkflow) {}

  async buildInsight(
    companyName: string,
    candidate: DetectedEventCandidate,
    context: { engagementStage?: string; hasOpenProposal?: boolean },
  ): Promise<InsightDraft> {
    const defaults = catalogFor(candidate.type);

    let ai: Partial<{
      whyItMatters: string;
      aiSummary: string;
      suggestedAction: string;
      actionType: string;
      importance: number;
      severity: string;
      urgency: string;
      businessImpact: string;
      judgmentConfidence: number;
    }> = {};

    try {
      const excerpt =
        typeof candidate.evidence?.excerpt === 'string'
          ? candidate.evidence.excerpt
          : typeof candidate.evidence?.searchHitsMarkdown === 'string'
            ? candidate.evidence.searchHitsMarkdown
            : undefined;

      ai = await this.insightAi.run({
        companyName,
        eventType: candidate.type,
        title: candidate.title,
        summary: candidate.summary,
        evidenceExcerpt: excerpt,
        context,
        catalogHint: defaults.suggestedAction,
      });
    } catch {
      // catalog fallback
    }

    const importance = clamp(
      ai.importance ?? defaults.defaultImportance,
      1,
      5,
    );

    return {
      whyItMatters:
        ai.whyItMatters?.trim() ||
        `${candidate.title} may affect commercial timing or positioning.`,
      aiSummary: ai.aiSummary?.trim() || candidate.summary,
      suggestedAction: ai.suggestedAction?.trim() || defaults.suggestedAction,
      actionType: parseActionType(ai.actionType) ?? defaults.actionType,
      importance,
      severity:
        parseSeverity(ai.severity) ?? importanceToSeverity(importance),
      urgency: parseUrgency(ai.urgency) ?? defaults.defaultUrgency,
      businessImpact:
        parseImpact(ai.businessImpact) ?? defaults.defaultImpact,
      judgmentConfidence: clamp(ai.judgmentConfidence ?? 0.7, 0, 1),
    };
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function importanceToSeverity(i: number): InsightDraft['severity'] {
  if (i >= 5) return 'CRITICAL';
  if (i >= 4) return 'HIGH';
  if (i >= 3) return 'MEDIUM';
  return 'LOW';
}

function parseActionType(raw?: string): OpportunityActionType | null {
  if (!raw) return null;
  const v = raw.toUpperCase();
  return ACTION_TYPES.has(v) ? (v as OpportunityActionType) : null;
}

function parseSeverity(raw?: string): InsightDraft['severity'] | null {
  const v = raw?.toUpperCase();
  if (v === 'LOW' || v === 'MEDIUM' || v === 'HIGH' || v === 'CRITICAL') {
    return v;
  }
  return null;
}

function parseUrgency(raw?: string): InsightDraft['urgency'] | null {
  const v = raw?.toUpperCase();
  if (v === 'LATER' || v === 'THIS_WEEK' || v === 'TODAY') return v;
  return null;
}

function parseImpact(raw?: string): InsightDraft['businessImpact'] | null {
  const v = raw?.toUpperCase();
  if (v === 'LOW' || v === 'MEDIUM' || v === 'HIGH') return v;
  return null;
}
