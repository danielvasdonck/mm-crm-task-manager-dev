import { AsyncLocalStorage } from 'node:async_hooks';
import type { AiJobType } from '@prisma/client';

export type AiUsageContext = {
  aiJobId?: string;
  jobType?: AiJobType;
  entityId?: string;
};

export const aiUsageContext = new AsyncLocalStorage<AiUsageContext>();

export function runWithAiUsageContext<T>(
  context: AiUsageContext,
  fn: () => Promise<T>,
): Promise<T> {
  return aiUsageContext.run(context, fn);
}
