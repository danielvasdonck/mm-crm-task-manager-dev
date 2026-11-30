import type { AiJobStatus, AiJobType } from '@prisma/client';

export type AiJobResponse = {
  id: string;
  type: AiJobType;
  status: AiJobStatus;
  entityId: string;
  result: unknown;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};
