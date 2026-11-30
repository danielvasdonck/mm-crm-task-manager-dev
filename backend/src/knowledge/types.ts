export type KnowledgeSourceType =
  | 'DOCUMENT'
  | 'MEETING'
  | 'MEETING_ANALYSIS'
  | 'QUESTIONNAIRE'
  | 'ATTACHMENT'
  | 'LEAD_ATTACHMENT'
  | 'RESEARCH_BRIEF'
  | 'ACTIVITY'
  | 'INTELLIGENCE_EVENT'
  | 'INTELLIGENCE_INSIGHT'
  | 'CLIENT_PROFILE'
  | 'DEAL';

export type CorpusChunk = {
  clientId: string;
  leadId?: string | null;
  sourceType: KnowledgeSourceType;
  sourceId: string;
  title: string;
  slot?: string | null;
  text: string;
  updatedAt?: string;
};

/** Output of structure-aware chunking before embedding */
export type TextChunk = {
  text: string;
  sectionTitle: string | null;
  headingPath: string[];
  tokenEstimate: number;
};

export type IndexedPointPayload = {
  clientId: string;
  leadId: string | null;
  sourceType: KnowledgeSourceType;
  sourceId: string;
  title: string;
  slot: string | null;
  chunkIndex: number;
  text: string;
  updatedAt: string | null;
  sectionTitle: string | null;
  headingPath: string | null;
  tokenEstimate: number;
};

export type ChatCitation = {
  title: string;
  sourceType: KnowledgeSourceType;
  sourceId: string;
  excerpt: string;
  score: number;
  sectionTitle?: string | null;
};

export type ChatResult = {
  answer: string;
  citations: ChatCitation[];
};
