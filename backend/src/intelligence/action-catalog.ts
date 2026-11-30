import { BusinessEventType, OpportunityActionType } from '@prisma/client';

export type ActionCatalogEntry = {
  actionType: OpportunityActionType;
  suggestedAction: string;
  defaultImportance: number;
  defaultUrgency: 'LATER' | 'THIS_WEEK' | 'TODAY';
  defaultImpact: 'LOW' | 'MEDIUM' | 'HIGH';
};

export const ACTION_CATALOG: Partial<
  Record<BusinessEventType, ActionCatalogEntry>
> = {
  PRICING_CHANGED: {
    actionType: OpportunityActionType.REVIEW_PROPOSAL,
    suggestedAction: 'Review proposal assumptions before the next meeting.',
    defaultImportance: 4,
    defaultUrgency: 'TODAY',
    defaultImpact: 'HIGH',
  },
  FUNDING: {
    actionType: OpportunityActionType.SCHEDULE_OUTREACH,
    suggestedAction:
      'Reach out within 48 hours — budget discussions are likely.',
    defaultImportance: 5,
    defaultUrgency: 'TODAY',
    defaultImpact: 'HIGH',
  },
  EXEC_CHANGE: {
    actionType: OpportunityActionType.UPDATE_STAKEHOLDERS,
    suggestedAction:
      'Update stakeholder map and reconnect with the executive team.',
    defaultImportance: 4,
    defaultUrgency: 'THIS_WEEK',
    defaultImpact: 'HIGH',
  },
  PRODUCT_LAUNCH: {
    actionType: OpportunityActionType.STRATEGY_NOTE,
    suggestedAction:
      'Add a strategy note on scope and positioning implications.',
    defaultImportance: 3,
    defaultUrgency: 'THIS_WEEK',
    defaultImpact: 'MEDIUM',
  },
  WEBSITE_CHANGED: {
    actionType: OpportunityActionType.REVIEW_POSITIONING,
    suggestedAction:
      'Check whether current scoping still matches their public offer.',
    defaultImportance: 3,
    defaultUrgency: 'THIS_WEEK',
    defaultImpact: 'MEDIUM',
  },
  COMPETITOR_MOVE: {
    actionType: OpportunityActionType.COMPETITIVE_BRIEF,
    suggestedAction: 'Prepare a competitive positioning brief.',
    defaultImportance: 4,
    defaultUrgency: 'THIS_WEEK',
    defaultImpact: 'HIGH',
  },
  EXPANSION: {
    actionType: OpportunityActionType.SCHEDULE_OUTREACH,
    suggestedAction: 'Schedule a call — expansion often unlocks new budget.',
    defaultImportance: 4,
    defaultUrgency: 'THIS_WEEK',
    defaultImpact: 'HIGH',
  },
};

export function catalogFor(type: BusinessEventType): ActionCatalogEntry {
  return (
    ACTION_CATALOG[type] ?? {
      actionType: OpportunityActionType.NONE,
      suggestedAction: 'Review this signal and decide whether to act.',
      defaultImportance: 2,
      defaultUrgency: 'LATER',
      defaultImpact: 'LOW',
    }
  );
}

/** Surface in Morning Intelligence only if this returns true */
export function shouldSurface(insight: {
  importance: number;
  severity: string;
  judgmentConfidence: number;
}): boolean {
  return (
    insight.importance >= 3 &&
    (insight.severity === 'MEDIUM' ||
      insight.severity === 'HIGH' ||
      insight.severity === 'CRITICAL') &&
    insight.judgmentConfidence >= 0.55
  );
}
