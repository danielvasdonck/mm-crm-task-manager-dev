import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateClient } from '../api/clients';
import { createContact, deleteContact, updateContact } from '../api/contacts';
import {
  createClientDocument,
  generateClientAnalysis,
  generateClientAdminPack,
  generateClientFollowUpQuestions,
  generateClientProposal,
  generateClientReportingSummary,
  generateClientScopingBrief,
  generateClientWorkPlan,
} from '../api/documents';
import type { ClientEngagementStage } from '../types/client';
import { useToast } from '../contexts/ToastContext';
import { useAiJob } from '../contexts/AiJobContext';
import { invalidateClientWorkspace } from '../utils/invalidate-workspace';
import type { Tab } from '../components/clients/client-detail.types';

type Options = {
  clientId: string;
  selectTab: (tab: Tab) => void;
};

export function useClientMutations({ clientId, selectTab }: Options) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { runTrackedJob, setRetryLast } = useAiJob();

  const invalidate = () => invalidateClientWorkspace(queryClient, clientId);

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

  const engagementMut = useMutation({
    mutationFn: (stage: ClientEngagementStage) =>
      updateClient(clientId, { engagementStage: stage }),
    onSuccess: (_, stage) => {
      invalidate();
      showToast(`Engagement marked ${stage.toLowerCase()}`, 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const createContactMut = useMutation({
    mutationFn: (data: Parameters<typeof createContact>[1]) =>
      createContact(clientId, data),
    onSuccess: () => {
      invalidate();
      showToast('Contact added', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  const deleteContactMut = useMutation({
    mutationFn: deleteContact,
    onSuccess: () => {
      invalidate();
      showToast('Contact removed', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  const updateContactMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof updateContact>[1] }) =>
      updateContact(id, data),
    onSuccess: () => {
      invalidate();
      showToast('Contact updated', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Update failed', 'error'),
  });

  const createMeetingMut = useMutation({
    mutationFn: (data: { title: string; notes: string }) =>
      createClientDocument(clientId, {
        slot: 'MEETINGS',
        kind: 'MEETING_NOTES',
        title: data.title,
        contentMarkdown: data.notes,
      }),
    onSuccess: () => {
      invalidate();
      showToast('Meeting notes saved', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  const followUpMut = useMutation({
    mutationFn: (vars: { meetingDocumentId?: string; additionalContext?: string }) =>
      wrapAi('Follow-up questions', () =>
        generateClientFollowUpQuestions(clientId, vars),
      ),
    onSuccess: () => selectTab('strategy'),
  });

  const proposalMut = useMutation({
    mutationFn: (vars?: { scopeNotes?: string; additionalContext?: string }) =>
      wrapAi('Proposal draft', () => generateClientProposal(clientId, vars)),
    onSuccess: () => selectTab('proposal'),
  });

  const scopingMut = useMutation({
    mutationFn: (vars?: { teamNotes?: string; additionalContext?: string }) =>
      wrapAi('Scoping brief', () => generateClientScopingBrief(clientId, vars)),
    onSuccess: () => selectTab('strategy'),
  });

  const analysisMut = useMutation({
    mutationFn: (vars?: {
      meetingDocumentId?: string;
      additionalContext?: string;
    }) =>
      wrapAi('Situational analysis', () =>
        generateClientAnalysis(clientId, vars),
      ),
    onSuccess: () => selectTab('analysis'),
  });

  const workPlanMut = useMutation({
    mutationFn: (vars?: { teamNotes?: string; additionalContext?: string }) =>
      wrapAi('Work plan', () => generateClientWorkPlan(clientId, vars)),
    onSuccess: () => selectTab('work'),
  });

  const reportingMut = useMutation({
    mutationFn: (vars?: { teamNotes?: string; additionalContext?: string }) =>
      wrapAi('Reporting summary', () =>
        generateClientReportingSummary(clientId, vars),
      ),
    onSuccess: () => selectTab('reporting'),
  });

  const adminPackMut = useMutation({
    mutationFn: (vars?: { teamNotes?: string; additionalContext?: string }) =>
      wrapAi('Admin pack', () => generateClientAdminPack(clientId, vars)),
    onSuccess: () => selectTab('admin'),
  });

  return {
    engagementMut,
    createContactMut,
    deleteContactMut,
    updateContactMut,
    createMeetingMut,
    followUpMut,
    proposalMut,
    scopingMut,
    analysisMut,
    workPlanMut,
    reportingMut,
    adminPackMut,
  };
}
