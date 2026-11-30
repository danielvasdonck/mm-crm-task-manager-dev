import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
  createClientDocument,
  deleteDocument,
  generateClientWorkPlan,
  updateDocument,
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
  workPlanDoc?: ClientDocument;
  draftDocs: ClientDocument[];
  finalDocs: ClientDocument[];
  canWork: boolean;
  hasProposal: boolean;
};

export function ClientWorkPanel({
  clientId,
  workPlanDoc,
  draftDocs,
  finalDocs,
  canWork,
  hasProposal,
}: Props) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [teamNotes, setTeamNotes] = useState('');

  const manualDraftDocs = draftDocs.filter((d) => d.mergeKey !== 'work-plan');

  const invalidate = () => {
    invalidateClientWorkspace(queryClient, clientId);
  };

  const workPlanMut = useTrackedAiMutation(
    'Work plan',
    (additionalContext?: string) =>
      generateClientWorkPlan(clientId, {
        teamNotes: teamNotes.trim() || undefined,
        additionalContext: additionalContext || undefined,
      }),
    invalidate,
  );

  const createDraftMut = useMutation({
    mutationFn: () =>
      createClientDocument(clientId, {
        slot: 'WORK_DRAFT',
        kind: 'OTHER',
        title: draftTitle.trim(),
        contentMarkdown: draftContent.trim(),
      }),
    onSuccess: () => {
      invalidate();
      setDraftTitle('');
      setDraftContent('');
      showToast('Draft saved', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  const deleteDocMut = useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      invalidate();
      showToast('Document deleted', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error'),
  });

  const promoteMut = useMutation({
    mutationFn: (docId: string) => updateDocument(docId, { slot: 'WORK_FINAL' }),
    onSuccess: () => {
      invalidate();
      showToast('Marked as final deliverable', 'success');
    },
    onError: (err) =>
      showToast(err instanceof Error ? err.message : 'Failed', 'error'),
  });

  if (!canWork) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="text-lg font-semibold text-mm-text">05 Work</h2>
        <p className="mt-2 text-sm text-mm-muted">
          Mark this engagement <strong>Won</strong> on the Overview tab to start
          storing drafts and final deliverables here.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">Work plan (AI)</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Turns the won proposal into a delivery kickoff — checklist, phases, creative
          brief, and client inputs. Auto-generated when you mark the deal Won (if a
          proposal exists).
        </p>

        <div className="mb-4 space-y-3">
          <textarea
            rows={3}
            placeholder="Optional team notes — kickoff date, assigned lead, production constraints…"
            value={teamNotes}
            onChange={(e) => setTeamNotes(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="button"
            disabled={workPlanMut.isPending || !hasProposal}
            onClick={() => workPlanMut.mutate(undefined)}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {workPlanMut.isPending
              ? 'Generating…'
              : workPlanDoc
                ? 'Regenerate work plan'
                : 'Generate work plan'}
          </button>
          {!hasProposal && (
            <p className="text-sm text-amber-700">
              Proposal draft required — generate on the Proposal tab first.
            </p>
          )}
          {workPlanMut.isError && (
            <p className="text-sm text-red-600">Failed to generate work plan. Try again.</p>
          )}
        </div>

        {workPlanDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">{workPlanDoc.title}</p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated {new Date(workPlanDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={workPlanDoc}
              downloadLabel="Download work plan"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            <RegeneratePanel
              hasExisting
              isPending={workPlanMut.isPending}
              onRegenerate={(additionalContext) => workPlanMut.mutate(additionalContext)}
            />
          </>
        ) : (
          <p className="text-sm text-mm-muted">No work plan yet.</p>
        )}
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">Other draft work</h2>
        <p className="mb-4 text-sm text-mm-muted">
          WIP markdown notes and files — copy, creative briefs, internal drafts.
        </p>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createDraftMut.mutate();
          }}
          className="mb-6 space-y-3"
        >
          <input
            required
            placeholder="Title *"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={8}
            placeholder="Draft content (markdown)…"
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="submit"
            disabled={createDraftMut.isPending}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {createDraftMut.isPending ? 'Saving…' : 'Add draft doc'}
          </button>
        </form>

        {manualDraftDocs.length === 0 ? (
          <p className="text-sm text-mm-muted">No other draft documents yet.</p>
        ) : (
          <ul className="space-y-6">
            {manualDraftDocs.map((doc) => (
              <li key={doc.id} className="rounded-lg border border-mm-border p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-mm-text">{doc.title}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={promoteMut.isPending}
                      onClick={() => promoteMut.mutate(doc.id)}
                      className="rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
                    >
                      Mark as final
                    </button>
                    <button
                      type="button"
                      disabled={deleteDocMut.isPending}
                      onClick={() => deleteDocMut.mutate(doc.id)}
                      className="text-sm text-red-600 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p className="mb-2 text-xs text-neutral-400">
                  Updated {new Date(doc.updatedAt).toLocaleString()}
                </p>
                <EditableDocument
                  doc={doc}
                  downloadLabel="Download draft"
                  invalidateKeys={clientDocumentInvalidateKeys(clientId)}
                />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6">
          <ClientAttachmentsPanel
            clientId={clientId}
            slot="WORK_DRAFT"
            title="Draft files"
            description="Upload PDF, DOCX, TXT, or XLSX (e.g. project tracker)."
            accept=".pdf,.docx,.txt,.xlsx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            showIncludeInAi={false}
          />
        </div>
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">Final deliverables</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Approved outputs ready for the client.
        </p>

        {finalDocs.length === 0 ? (
          <p className="text-sm text-mm-muted">No final documents yet.</p>
        ) : (
          <ul className="space-y-6">
            {finalDocs.map((doc) => (
              <li
                key={doc.id}
                className="rounded-lg border border-green-200 bg-green-50/50 p-4"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-mm-text">{doc.title}</p>
                  <button
                    type="button"
                    disabled={deleteDocMut.isPending}
                    onClick={() => deleteDocMut.mutate(doc.id)}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Delete
                  </button>
                </div>
                <p className="mb-2 text-xs text-neutral-400">
                  Updated {new Date(doc.updatedAt).toLocaleString()}
                </p>
                <EditableDocument
                  doc={doc}
                  downloadLabel="Download final deliverable"
                  invalidateKeys={clientDocumentInvalidateKeys(clientId)}
                />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6">
          <ClientAttachmentsPanel
            clientId={clientId}
            slot="WORK_FINAL"
            title="Final files"
            description="Upload approved deliverables (PDF, DOCX, etc.)."
            accept=".pdf,.docx,.txt,.xlsx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            showIncludeInAi={false}
          />
        </div>
      </section>
    </div>
  );
}