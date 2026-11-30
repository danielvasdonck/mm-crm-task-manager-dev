export type AiContextSectionStatus = 'ok' | 'partial' | 'missing' | 'skipped';

export interface AiContextSection {
  id: string;
  label: string;
  status: AiContextSectionStatus;
  charCount: number;
  preview: string;
  fullAvailable: boolean;
  source?: string;
  meta?: Record<string, string | number | boolean>;
}

export interface AiContextPreview {
  workflow: 'lead-research' | 'client-proposal';
  model: string;
  systemPromptId: string;
  systemPromptLabel: string;
  sections: AiContextSection[];
  assembledUserPrompt: string;
  totalUserChars: number;
  estimatedTokens: number;
  warnings: string[];
  canGenerate: boolean;
  blockers: string[];
}
