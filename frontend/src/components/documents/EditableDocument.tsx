import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { updateDocument } from '../../api/documents';
import type { ClientDocument } from '../../types/document';
import { DocumentDownloadButtons } from './DocumentDownloadButtons';

type Props = {
  doc: ClientDocument;
  /** e.g. ['client', clientId] */
  invalidateKeys?: unknown[][];
  downloadLabel?: string;
};

export function EditableDocument({
  doc,
  invalidateKeys = [],
  downloadLabel,
}: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.contentMarkdown ?? '');

  useEffect(() => {
    setTitle(doc.title);
    setContent(doc.contentMarkdown ?? '');
  }, [doc.id, doc.title, doc.contentMarkdown]);

  const saveMut = useMutation({
    mutationFn: () =>
      updateDocument(doc.id, {
        title: title.trim(),
        contentMarkdown: content,
      }),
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
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg"
          >
            Edit
          </button>
          <DocumentDownloadButtons
            documentId={doc.id}
            title={doc.title}
            label={downloadLabel}
            disabled={!doc.contentMarkdown?.trim()}
          />
        </div>
        {!doc.contentMarkdown ? (
          <p className="text-sm text-mm-muted">No content.</p>
        ) : (
          <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-mm-bg p-4 font-sans text-sm leading-relaxed text-neutral-700">
            {doc.contentMarkdown}
          </pre>
        )}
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
            setTitle(doc.title);
            setContent(doc.contentMarkdown ?? '');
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