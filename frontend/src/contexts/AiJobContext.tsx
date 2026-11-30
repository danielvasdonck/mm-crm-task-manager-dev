import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getAiJob, type AiJob } from '../api/ai-jobs';

type ActiveJob = {
  id: string;
  label: string;
  status: AiJob['status'];
  error: string | null;
};

type AiJobContextValue = {
  activeJob: ActiveJob | null;
  runTrackedJob: <T>(
    label: string,
    runner: () => Promise<T>,
  ) => Promise<T>;
  clearJob: () => void;
  retryLast: (() => void) | null;
  setRetryLast: (fn: (() => void) | null) => void;
};

const AiJobContext = createContext<AiJobContextValue | null>(null);

const POLL_MS = 2000;
const MAX_POLL_MS = 10 * 60 * 1000;

export function AiJobProvider({ children }: { children: ReactNode }) {
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [retryLast, setRetryLast] = useState<(() => void) | null>(null);

  const clearJob = useCallback(() => setActiveJob(null), []);

  const runTrackedJob = useCallback(
    async <T,>(label: string, runner: () => Promise<T>): Promise<T> => {
      setActiveJob({ id: 'pending', label, status: 'RUNNING', error: null });
      try {
        const result = await runner();
        setActiveJob(null);
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setActiveJob({
          id: 'failed',
          label,
          status: 'FAILED',
          error: message,
        });
        throw err;
      }
    },
    [],
  );

  const value = useMemo(
    () => ({
      activeJob,
      runTrackedJob,
      clearJob,
      retryLast,
      setRetryLast,
    }),
    [activeJob, runTrackedJob, clearJob, retryLast],
  );

  return (
    <AiJobContext.Provider value={value}>
      {children}
    </AiJobContext.Provider>
  );
}

export function useAiJob() {
  const ctx = useContext(AiJobContext);
  if (!ctx) throw new Error('useAiJob must be used within AiJobProvider');
  return ctx;
}

/** Poll an enqueued job id with global banner feedback. */
export async function pollAiJobWithBanner(
  jobId: string,
  label: string,
  setActive: (job: ActiveJob | null) => void,
): Promise<unknown> {
  const started = Date.now();
  setActive({ id: jobId, label, status: 'RUNNING', error: null });
  while (Date.now() - started < MAX_POLL_MS) {
    const job = await getAiJob(jobId);
    if (job.status === 'COMPLETED') {
      setActive(null);
      return job.result;
    }
    if (job.status === 'FAILED') {
      const error = job.error ?? 'AI job failed';
      setActive({ id: jobId, label, status: 'FAILED', error });
      throw new Error(error);
    }
    setActive({ id: jobId, label, status: job.status, error: null });
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  const error = 'AI job timed out — check back in a moment';
  setActive({ id: jobId, label, status: 'FAILED', error });
  throw new Error(error);
}
