import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  approveQuestionnaire,
  generateQuestionnaire,
  markQuestionnaireSent,
} from '../api/leads';
import { invalidateLeadWorkspace } from '../utils/invalidate-workspace';
import type { Questionnaire } from '../types/lead';

const STATUS_LABELS: Record<Questionnaire['status'], string> = {
  DRAFT: 'Draft',
  APPROVED: 'Approved',
  SENT: 'Sent',
  COMPLETED: 'Completed',
};

type Props = {
  leadId: string;
  questionnaire?: Questionnaire;
  canGenerate: boolean;
};

export function QuestionnaireActions({ leadId, questionnaire, canGenerate }: Props) {
  const qc = useQueryClient();
  const invalidate = () => invalidateLeadWorkspace(qc, leadId);

  const genMut = useMutation({
    mutationFn: () => generateQuestionnaire(leadId),
    onSuccess: invalidate,
  });
  const approveMut = useMutation({
    mutationFn: () => approveQuestionnaire(questionnaire!.id),
    onSuccess: invalidate,
  });
  const sentMut = useMutation({
    mutationFn: () => markQuestionnaireSent(questionnaire!.id),
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!canGenerate || genMut.isPending}
          onClick={() => genMut.mutate()}
          className="rounded-lg bg-mm-text px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          {genMut.isPending
            ? 'Generating…'
            : questionnaire
              ? 'Regenerate questionnaire'
              : 'Generate questionnaire'}
        </button>
        {questionnaire?.status === 'DRAFT' && (
          <button
            type="button"
            disabled={approveMut.isPending}
            onClick={() => approveMut.mutate()}
            className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
          >
            {approveMut.isPending ? 'Approving…' : 'Approve'}
          </button>
        )}
        {questionnaire?.status === 'APPROVED' && (
          <button
            type="button"
            disabled={sentMut.isPending}
            onClick={() => sentMut.mutate()}
            className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg disabled:opacity-50"
          >
            {sentMut.isPending ? 'Updating…' : 'Mark sent (no email yet)'}
          </button>
        )}
        {questionnaire && (
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-neutral-700">
            {STATUS_LABELS[questionnaire.status]}
          </span>
        )}
      </div>
      {!canGenerate && (
        <p className="text-sm text-mm-muted">
          Requires an approved research dossier and a saved discovery analysis.
        </p>
      )}
      {genMut.isError && (
        <p className="text-sm text-red-600">Failed to generate questionnaire.</p>
      )}
    </div>
  );
}
