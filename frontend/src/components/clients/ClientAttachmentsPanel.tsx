import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import {
  deleteAttachment,
  getClientAttachments,
  updateAttachmentInclude,
  uploadClientAttachment,
} from '../../api/attachments';
import { downloadAttachment } from '../../api/client';
import type { DocumentSlot } from '../../types/document';
import {
    attachmentExtractionClass,
    attachmentExtractionLabel,
  } from '../../utils/attachment-extraction-status';
  

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  clientId: string;
  slot?: DocumentSlot;
  title?: string;
  description?: string;
  accept?: string;
  showIncludeInAi?: boolean;
};

export function ClientAttachmentsPanel({
  clientId,
  slot = 'SOURCE',
  title = 'Source files',
  description = 'Upload PDF, DOCX, TXT, or XLSX. Text is extracted and included when you Generate or Regenerate AI content.',
  accept = '.pdf,.docx,.txt,.xlsx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  showIncludeInAi = true,
}: Props) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const queryKey = ['client-attachments', clientId, slot] as const;

  const { data: attachments = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => getClientAttachments(clientId, slot),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['client-attachments', clientId] });
  };

  const uploadMut = useMutation({
    mutationFn: (file: File) => uploadClientAttachment(clientId, file, slot),
    onSuccess: () => {
      invalidate();
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, includeInAi }: { id: string; includeInAi: boolean }) =>
      updateAttachmentInclude(id, includeInAi),
    onSuccess: invalidate,
  });

  const deleteMut = useMutation({
    mutationFn: deleteAttachment,
    onSuccess: invalidate,
  });

  return (
    <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
      <h2 className="mb-2 text-lg font-semibold text-mm-text">{title}</h2>
      <p className="mb-4 text-sm text-mm-muted">{description}</p>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          className="text-sm text-mm-muted"
          disabled={uploadMut.isPending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) uploadMut.mutate(file);
          }}
        />
        {uploadMut.isPending && (
          <span className="text-sm text-mm-muted">Uploading…</span>
        )}
        {uploadMut.isError && (
          <span className="text-sm text-red-600">Upload failed.</span>
        )}
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-mm-muted">Loading attachments…</p>
      ) : attachments.length === 0 ? (
        <p className="mt-4 text-sm text-mm-muted">No files uploaded yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-mm-border rounded-lg border border-mm-border">
          {attachments.map((a) => {
            const extraction = attachmentExtractionLabel(a);
            return (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => downloadAttachment(a.id, a.filename)}
                  className="font-medium text-blue-700 hover:underline"
                >
                  {a.filename}
                </button>
                <p className={`text-xs ${attachmentExtractionClass(extraction.tone)}`}>
                  {formatBytes(a.sizeBytes)} · {extraction.label}
                  {a.extractionMethod ? ` · ${a.extractionMethod}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {showIncludeInAi && (
                  <label className="flex items-center gap-2 text-sm text-neutral-700">
                    <input
                      type="checkbox"
                      checked={a.includeInAi}
                      disabled={toggleMut.isPending}
                      onChange={() =>
                        toggleMut.mutate({ id: a.id, includeInAi: !a.includeInAi })
                      }
                    />
                    Include in AI
                  </label>
                )}
                <button
                  type="button"
                  disabled={deleteMut.isPending}
                  onClick={() => deleteMut.mutate(a.id)}
                  className="text-sm text-red-600 hover:text-red-700"
                >
                  Delete
                </button>
              </div>
            </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}