import { useMutation } from '@tanstack/react-query';
import { useToast } from '../contexts/ToastContext';
import { useAiJob } from '../contexts/AiJobContext';

export function useTrackedAiMutation<TVars = void>(
  label: string,
  fn: (vars: TVars) => Promise<unknown>,
  onSuccess?: () => void,
) {
  const { showToast } = useToast();
  const { runTrackedJob, setRetryLast } = useAiJob();

  return useMutation({
    mutationFn: (vars: TVars) =>
      runTrackedJob(label, () => fn(vars))
        .then((result) => {
          showToast(`${label} complete`, 'success');
          onSuccess?.();
          return result;
        })
        .catch((err) => {
          showToast(
            err instanceof Error ? err.message : `${label} failed`,
            'error',
          );
          setRetryLast(() => {
            void runTrackedJob(label, () => fn(vars));
          });
          throw err;
        }),
  });
}
