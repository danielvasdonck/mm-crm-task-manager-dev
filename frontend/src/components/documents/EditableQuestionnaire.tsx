import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { updateQuestionnaire } from '../../api/leads';
import { invalidateLeadWorkspace } from '../../utils/invalidate-workspace';

type Questionnaire = {
  id: string;
  title: string;
  content: string;
};

type Props = {
  leadId: string;
  questionnaire: Questionnaire;
};

export function EditableQuestionnaire({ leadId, questionnaire }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(questionnaire.title);
  const [content, setContent] = useState(questionnaire.content);

  useEffect(() => {
    setTitle(questionnaire.title);
    setContent(questionnaire.content);
  }, [questionnaire.id, questionnaire.title, questionnaire.content]);

  const saveMut = useMutation({
    mutationFn: () => updateQuestionnaire(questionnaire.id, { title: title.trim(), content }),
    onSuccess: () => {
      invalidateLeadWorkspace(queryClient, leadId);
      setEditing(false);
    },
  });

  if (!editing) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg"
        >
          Edit
        </button>
        <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-mm-bg p-4 font-sans text-sm leading-relaxed text-neutral-700">
          {questionnaire.content}
        </pre>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
      />
      <textarea
        rows={18}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="w-full rounded-lg border border-mm-border p-3 font-mono text-sm"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={saveMut.isPending || !title.trim()}
          onClick={() => saveMut.mutate()}
          className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {saveMut.isPending ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => {
            setTitle(questionnaire.title);
            setContent(questionnaire.content);
            setEditing(false);
          }}
          className="rounded-lg border border-mm-border px-4 py-2 text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
