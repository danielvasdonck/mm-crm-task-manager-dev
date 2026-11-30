import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { updateDiscoveryAnalysis } from '../../api/leads';
import type { DiscoveryAnalysis } from '../../types/lead';

type Props = {
  analysis: DiscoveryAnalysis;
  invalidateKeys?: unknown[][];
};

export function EditableDiscoveryAnalysis({ analysis, invalidateKeys = [] }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(analysis.rawAnalysis ?? '');

  useEffect(() => {
    setContent(analysis.rawAnalysis ?? '');
  }, [analysis.id, analysis.rawAnalysis]);

  const saveMut = useMutation({
    mutationFn: () =>
      updateDiscoveryAnalysis(analysis.id, { contentMarkdown: content }),
    onSuccess: () => {
      invalidateKeys.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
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
        {!analysis.rawAnalysis ? (
          <p className="text-sm text-mm-muted">No content.</p>
        ) : (
          <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-mm-bg p-4 font-sans text-sm leading-relaxed text-neutral-700">
            {analysis.rawAnalysis}
          </pre>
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
          disabled={saveMut.isPending || !content.trim()}
          onClick={() => saveMut.mutate()}
          className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {saveMut.isPending ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => {
            setContent(analysis.rawAnalysis ?? '');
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