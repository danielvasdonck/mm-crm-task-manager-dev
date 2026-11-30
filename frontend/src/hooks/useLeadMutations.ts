import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  approveLead,
  approveResearch,
  disqualifyLead,
  generateFollowUpQuestions,
  generateLeadAnalysis,
  generateResearch,
  promoteLead,
  updateLead,
} from '../api/leads';
import type { UpdateLeadInput } from '../types/lead';
import { useToast } from '../contexts/ToastContext';
import { useAiJob } from '../contexts/AiJobContext';
import { invalidateLeadWorkspace } from '../utils/invalidate-workspace';

type Options = {
  leadId: string;
  onIntakeSaved?: () => void;
  onFollowUpSuccess?: () => void;
  onAnalysisSuccess?: () => void;
};

export function useLeadMutations({
  leadId,
  onIntakeSaved,
  onFollowUpSuccess,
  onAnalysisSuccess,
}: Options) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { runTrackedJob, setRetryLast } = useAiJob();

  const invalidate = () => {
    invalidateLeadWorkspace(queryClient, leadId);
    queryClient.invalidateQueries({ queryKey: ['deals'] });
  };

  const wrapAi = <T,>(label: string, fn: () => Promise<T>) =>
    runTrackedJob(label, fn)
      .then((result) => {
        showToast(`${label} complete`, 'success');
        invalidate();
        return result;
      })
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : `${label} failed`,
          'error',
        );
        setRetryLast(() => {
          void wrapAi(label, fn);
        });
        throw err;
      });

  const approveMut = useMutation({
    mutationFn: () => approveLead(leadId),
    onSuccess: () => {
      invalidate();
      showToast('Lead accepted', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Accept failed', 'error'),
  });

  const disqualifyMut = useMutation({
    mutationFn: () => disqualifyLead(leadId, { outcome: 'lost' }),
    onSuccess: () => {
      invalidate();
      showToast('Lead archived', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Archive failed', 'error'),
  });

  const spamMut = useMutation({
    mutationFn: () => disqualifyLead(leadId, { outcome: 'spam' }),
    onSuccess: () => {
      invalidate();
      showToast('Marked as spam', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  const genResearchMut = useMutation({
    mutationFn: (additionalContext?: string) =>
      wrapAi('Research dossier', () =>
        generateResearch(leadId, {
          additionalContext: additionalContext || undefined,
        }),
      ),
  });

  const approveResearchMut = useMutation({
    mutationFn: () => approveResearch(leadId),
    onSuccess: () => {
      invalidate();
      showToast('Dossier approved', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Approve failed', 'error'),
  });

  const promoteMut = useMutation({
    mutationFn: () => promoteLead(leadId),
    onSuccess: () => {
      invalidate();
      showToast('Promoted to client', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Promote failed', 'error'),
  });

  const updateLeadMut = useMutation({
    mutationFn: (data: UpdateLeadInput) => updateLead(leadId, data),
    onSuccess: () => {
      onIntakeSaved?.();
      invalidate();
      showToast('Intake saved', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Save failed', 'error'),
  });

  const followUpMut = useMutation({
    mutationFn: (vars?: {
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    }) =>
      wrapAi('Follow-up questions', () =>
        generateFollowUpQuestions(leadId, {
          meetingSummary: vars?.meetingSummary,
          meetingTitle: vars?.meetingTitle,
          additionalContext: vars?.additionalContext,
        }),
      ),
    onSuccess: () => onFollowUpSuccess?.(),
  });

  const analysisMut = useMutation({
    mutationFn: (vars?: {
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    }) =>
      wrapAi('Situational analysis', () =>
        generateLeadAnalysis(leadId, {
          meetingSummary: vars?.meetingSummary,
          meetingTitle: vars?.meetingTitle,
          additionalContext: vars?.additionalContext,
        }),
      ),
    onSuccess: () => onAnalysisSuccess?.(),
  });

  return {
    approveMut,
    disqualifyMut,
    spamMut,
    genResearchMut,
    approveResearchMut,
    promoteMut,
    updateLeadMut,
    followUpMut,
    analysisMut,
  };
}
