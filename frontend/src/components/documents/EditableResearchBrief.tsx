import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { updateResearchBrief } from '../../api/leads';
import { invalidateLeadWorkspace } from '../../utils/invalidate-workspace';
import type { ResearchBrief } from '../../types/lead';

type Props = {
  leadId: string;
  brief: ResearchBrief;
};

export function EditableResearchBrief({ leadId, brief }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(brief.rawMarkdown ?? '');

  useEffect(() => {
    setContent(brief.rawMarkdown ?? '');
  }, [brief.id, brief.rawMarkdown]);

  const saveMut = useMutation({
    mutationFn: () => updateResearchBrief(leadId, { rawMarkdown: content }),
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
          Edit dossier
        </button>
        {brief.rawMarkdown ? (
          <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-mm-bg p-4 font-sans text-sm leading-relaxed text-neutral-700">
            {brief.rawMarkdown}
          </pre>
        ) : (
          <p className="text-sm text-mm-muted">No markdown dossier — edit to add content.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <textarea
        rows={18}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="w-full rounded-lg border border-mm-border p-3 font-mono text-sm"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={saveMut.isPending}
          onClick={() => saveMut.mutate()}
          className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {saveMut.isPending ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => {
            setContent(brief.rawMarkdown ?? '');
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
