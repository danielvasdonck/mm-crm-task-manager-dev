import {
  BusinessEventCategory,
  BusinessEventType,
  OpportunityActionType,
} from '@prisma/client';

export type DetectedEventCandidate = {
  category: BusinessEventCategory;
  type: BusinessEventType;
  title: string;
  summary: string;
  sourceUrl?: string;
  evidence?: Record<string, unknown>;
  detectionConfidence: number;
  dedupeKey: string;
};

export type InsightDraft = {
  whyItMatters: string;
  aiSummary: string;
  suggestedAction: string;
  actionType: OpportunityActionType;
  importance: number; // 1–5
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  urgency: 'LATER' | 'THIS_WEEK' | 'TODAY';
  businessImpact: 'LOW' | 'MEDIUM' | 'HIGH';
  judgmentConfidence: number;
};
