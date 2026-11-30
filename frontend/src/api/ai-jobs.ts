import { api } from './client';

export type AiJobStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export type AiJob = {
  id: string;
  type: string;
  status: AiJobStatus;
  entityId: string;
  result: unknown;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};

const POLL_MS = 2000;
const MAX_POLL_MS = 10 * 60 * 1000;

export function getAiJob(id: string) {
  return api<AiJob>(`/ai-jobs/${id}`);
}

export async function pollAiJob<T>(jobId: string): Promise<T> {
  const started = Date.now();
  while (Date.now() - started < MAX_POLL_MS) {
    const job = await getAiJob(jobId);
    if (job.status === 'COMPLETED') return job.result as T;
    if (job.status === 'FAILED') throw new Error(job.error ?? 'AI job failed');
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  throw new Error('AI job timed out — check back in a moment');
}

export async function runAiJob<T>(
  path: string,
  options?: { body?: string },
): Promise<T> {
  const job = await api<AiJob>(path, {
    method: 'POST',
    body: options?.body ?? '{}',
  });
  return pollAiJob<T>(job.id);
}
