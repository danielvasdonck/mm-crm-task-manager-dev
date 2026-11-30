import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { updateQuestionnaire } from '../api/leads';
import { invalidateLeadWorkspace } from '../utils/invalidate-workspace';
import type { Questionnaire } from '../types/lead';

type Props = {
  leadId: string;
  questionnaire: Questionnaire;
};

export function QuestionnaireResponsesPanel({ leadId, questionnaire }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(!questionnaire.answers?.trim());
  const [answers, setAnswers] = useState(questionnaire.answers ?? '');

  useEffect(() => {
    setAnswers(questionnaire.answers ?? '');
    setEditing(!questionnaire.answers?.trim());
  }, [questionnaire.id, questionnaire.answers]);

  const saveMut = useMutation({
    mutationFn: (markComplete: boolean) =>
      updateQuestionnaire(questionnaire.id, {
        answers,
        markComplete,
      }),
    onSuccess: () => {
      invalidateLeadWorkspace(queryClient, leadId);
      setEditing(false);
    },
  });

  const isCompleted = questionnaire.status === 'COMPLETED';

  return (
    <div className="mt-4 rounded-lg border border-mm-border bg-mm-bg/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-mm-text">Client responses</h4>
        {isCompleted && (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
            Completed
            {questionnaire.completedAt
              ? ` · ${new Date(questionnaire.completedAt).toLocaleDateString()}`
              : ''}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-mm-muted">
        Paste email replies or type answers to the questionnaire questions above.
      </p>

      {!editing ? (
        <div className="mt-3 space-y-2">
          {questionnaire.answers?.trim() ? (
            <pre className="max-h-[24rem] overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-mm-surface p-4 font-sans text-sm leading-relaxed text-neutral-700">
              {questionnaire.answers}
            </pre>
          ) : (
            <p className="text-sm text-mm-muted">No responses recorded yet.</p>
          )}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg"
          >
            {questionnaire.answers?.trim() ? 'Edit responses' : 'Add responses'}
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <textarea
            rows={12}
            value={answers}
            onChange={(e) => setAnswers(e.target.value)}
            placeholder="Paste or type client answers here…&#10;&#10;Tip: mirror question numbers from the questionnaire above."
            className="w-full rounded-lg border border-mm-border bg-mm-surface p-3 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saveMut.isPending}
              onClick={() => saveMut.mutate(false)}
              className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
            >
              {saveMut.isPending ? 'Saving…' : 'Save draft'}
            </button>
            <button
              type="button"
              disabled={saveMut.isPending || !answers.trim()}
              onClick={() => saveMut.mutate(true)}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {saveMut.isPending ? 'Saving…' : 'Save & mark complete'}
            </button>
            {questionnaire.answers?.trim() && (
              <button
                type="button"
                onClick={() => {
                  setAnswers(questionnaire.answers ?? '');
                  setEditing(false);
                }}
                className="rounded-lg border border-mm-border px-4 py-2 text-sm"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
