import { api } from './client';
import type { AiUsageSummary } from '../types/ai-usage';

export function getAiUsageSummary() {
  return api<AiUsageSummary>('/ai-usage/summary');
}
