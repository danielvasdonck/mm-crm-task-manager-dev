import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { createClientDocument, deleteDocument } from '../../api/documents';
import type { ClientDocument, DocumentSlot } from '../../types/document';
import { EditableDocument } from '../documents/EditableDocument';
import { ClientAttachmentsPanel } from './ClientAttachmentsPanel';
import { ADMIN_TEMPLATES } from '../../constants/admin-templates';
import { invalidateClientWorkspace, clientDocumentInvalidateKeys } from '../../utils/invalidate-workspace';


type Props = {
  clientId: string;
  slot: Extract<DocumentSlot, 'REPORTING' | 'ADMIN'>;
  title: string;
  description: string;
  docs: ClientDocument[];
  attachmentSlot: Extract<DocumentSlot, 'REPORTING' | 'ADMIN'>;
};

export function ClientFolderPanel({
  clientId,
  slot,
  title,
  description,
  docs,
  attachmentSlot,
}: Props) {
  const queryClient = useQueryClient();
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');

  const invalidate = () => {
    invalidateClientWorkspace(queryClient, clientId);
  };

  const createMut = useMutation({
    mutationFn: () =>
      createClientDocument(clientId, {
        slot,
        kind: 'OTHER',
        title: docTitle.trim(),
        contentMarkdown: docContent.trim(),
      }),
    onSuccess: () => {
      invalidate();
      setDocTitle('');
      setDocContent('');
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteDocument,
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">{title}</h2>
        <p className="mb-4 text-sm text-mm-muted">{description}</p>

        {slot === 'ADMIN' && (
          <div className="mb-4 flex flex-wrap gap-2">
            {ADMIN_TEMPLATES.map((t) => (
              <button
                key={t.title}
                type="button"
                className="rounded-lg border border-mm-border px-3 py-1.5 text-sm hover:bg-mm-bg"
                onClick={() => {
                  setDocTitle(t.title);
                  setDocContent(t.content);
                }}
              >
                Use template: {t.title}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="mb-6 space-y-3"
        >
          <input
            required
            placeholder="Title *"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            className="w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={8}
            placeholder="Content (markdown)…"
            value={docContent}
            onChange={(e) => setDocContent(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="submit"
            disabled={createMut.isPending}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {createMut.isPending ? 'Saving…' : 'Add document'}
          </button>
        </form>

        {docs.length === 0 ? (
          <p className="text-sm text-mm-muted">No documents yet.</p>
        ) : (
          <ul className="space-y-6">
            {docs.map((doc) => (
              <li key={doc.id} className="rounded-lg border border-mm-border p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-mm-text">{doc.title}</p>
                  <button
                    type="button"
                    disabled={deleteMut.isPending}
                    onClick={() => deleteMut.mutate(doc.id)}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Delete
                  </button>
                </div>
                <EditableDocument
                  doc={doc}
                  downloadLabel="Download document"
                  invalidateKeys={clientDocumentInvalidateKeys(clientId)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <ClientAttachmentsPanel
        clientId={clientId}
        slot={attachmentSlot}
        title="Files"
        description="Upload PDF, DOCX, TXT, or XLSX."
        accept=".pdf,.docx,.txt,.xlsx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        showIncludeInAi={false}
      />
    </div>
  );
}