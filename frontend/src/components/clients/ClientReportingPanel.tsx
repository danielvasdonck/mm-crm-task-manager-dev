import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
  createClientDocument,
  deleteDocument,
  generateClientReportingSummary,
} from '../../api/documents';
import type { ClientDocument } from '../../types/document';
import { useToast } from '../../contexts/ToastContext';
import { useTrackedAiMutation } from '../../hooks/useTrackedAiMutation';
import { EditableDocument } from '../documents/EditableDocument';
import { RegeneratePanel } from '../documents/RegeneratePanel';
import { ClientAttachmentsPanel } from './ClientAttachmentsPanel';
import { invalidateClientWorkspace, clientDocumentInvalidateKeys } from '../../utils/invalidate-workspace';

type Props = {
  clientId: string;
  reportingSummaryDoc?: ClientDocument;
  otherDocs: ClientDocument[];
  canReport: boolean;
  hasReportingInputs: boolean;
};

export function ClientReportingPanel({
  clientId,
  reportingSummaryDoc,
  otherDocs,
  canReport,
  hasReportingInputs,
}: Props) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [teamNotes, setTeamNotes] = useState('');

  const invalidate = () => {
    invalidateClientWorkspace(queryClient, clientId);
  };

  const summaryMut = useTrackedAiMutation(
    'Reporting summary',
    (additionalContext?: string) =>
      generateClientReportingSummary(clientId, {
        teamNotes: teamNotes.trim() || undefined,
        additionalContext: additionalContext || undefined,
      }),
    invalidate,
  );

  const createMut = useMutation({
    mutationFn: () =>
      createClientDocument(clientId, {
        slot: 'REPORTING',
        kind: 'OTHER',
        title: docTitle.trim(),
        contentMarkdown: docContent.trim(),
      }),
    onSuccess: () => {
      invalidate();
      setDocTitle('');
      setDocContent('');
      showToast('Document added', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      invalidate();
      showToast('Document deleted', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  if (!canReport) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="text-lg font-semibold text-mm-text">06 Reporting</h2>
        <p className="mt-2 text-sm text-mm-muted">
          Mark this engagement <strong>Won</strong> to start reporting docs here.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">
          Reporting summary (AI)
        </h2>
        <p className="mb-4 text-sm text-mm-muted">
          Wrap-up narrative from proposal, work plan, and final deliverables —
          includes a client-facing email section.
        </p>

        <div className="mb-4 space-y-3">
          <textarea
            rows={3}
            placeholder="Optional team notes — campaign results, client feedback, metrics…"
            value={teamNotes}
            onChange={(e) => setTeamNotes(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="button"
            disabled={summaryMut.isPending || !hasReportingInputs}
            onClick={() => summaryMut.mutate(undefined)}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {summaryMut.isPending
              ? 'Generating…'
              : reportingSummaryDoc
                ? 'Regenerate summary'
                : 'Generate summary'}
          </button>
          {!hasReportingInputs && (
            <p className="text-sm text-amber-700">
              Need at least a proposal, work plan, or final deliverable first.
            </p>
          )}
          {summaryMut.isError && (
            <p className="text-sm text-red-600">
              Failed to generate reporting summary. Try again.
            </p>
          )}
        </div>

        {reportingSummaryDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">
              {reportingSummaryDoc.title}
            </p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated{' '}
              {new Date(reportingSummaryDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={reportingSummaryDoc}
              downloadLabel="Download reporting summary"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            <RegeneratePanel
              hasExisting
              isPending={summaryMut.isPending}
              onRegenerate={(additionalContext) =>
                summaryMut.mutate(additionalContext)
              }
            />
          </>
        ) : (
          <p className="text-sm text-mm-muted">No reporting summary yet.</p>
        )}
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">
          Other reporting docs
        </h2>
        <p className="mb-4 text-sm text-mm-muted">
          Campaign results, wrap-up notes, and extra summaries.
        </p>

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

        {otherDocs.length === 0 ? (
          <p className="text-sm text-mm-muted">No other documents yet.</p>
        ) : (
          <ul className="space-y-6">
            {otherDocs.map((doc) => (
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
                  downloadLabel="Download report"
                  invalidateKeys={clientDocumentInvalidateKeys(clientId)}
                />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6">
          <ClientAttachmentsPanel
            clientId={clientId}
            slot="REPORTING"
            title="Files"
            description="Upload PDF, DOCX, TXT, or XLSX."
            accept=".pdf,.docx,.txt,.xlsx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            showIncludeInAi={false}
          />
        </div>
      </section>
    </div>
  );
}