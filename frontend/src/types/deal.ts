export type DealStage =
  | 'LEAD'
  | 'QUALIFIED'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';

export const DEAL_STAGES: DealStage[] = [
  'LEAD',
  'QUALIFIED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
];

export const DEAL_STAGE_LABELS: Record<DealStage, string> = {
  LEAD: 'Lead',
  QUALIFIED: 'Qualified',
  PROPOSAL: 'Proposal',
  NEGOTIATION: 'Negotiation',
  WON: 'Won',
  LOST: 'Lost',
};

export const STAGE_DEFAULT_PROBABILITY: Record<DealStage, number> = {
  LEAD: 10,
  QUALIFIED: 25,
  PROPOSAL: 50,
  NEGOTIATION: 75,
  WON: 100,
  LOST: 0,
};

export interface Deal {
  id: string;
  clientId: string;
  title: string;
  value: string;
  currency: string;
  stage: DealStage;
  probability: number | null;
  expectedCloseDate: string | null;
  closedAt: string | null;
  ownerId: string | null;
  owner?: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
  };
}

export interface CreateDealInput {
  clientId: string;
  title: string;
  value: number;
  stage?: DealStage;
  expectedCloseDate?: string;
  ownerId?: string;
  probability?: number;
  currency?: string;
}