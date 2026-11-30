import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
  createClientDocument,
  deleteDocument,
  generateClientAdminPack,
} from '../../api/documents';
import type { ClientDocument } from '../../types/document';
import type { Deal } from '../../types/deal';
import { useToast } from '../../contexts/ToastContext';
import { useTrackedAiMutation } from '../../hooks/useTrackedAiMutation';
import { DEAL_STAGE_LABELS } from '../../types/deal';
import { formatDealCurrency } from '../../utils/deal-format';
import { EditableDocument } from '../documents/EditableDocument';
import { RegeneratePanel } from '../documents/RegeneratePanel';
import { ClientAttachmentsPanel } from './ClientAttachmentsPanel';
import { ADMIN_TEMPLATES } from '../../constants/admin-templates';
import {
  invalidateClientWorkspace,
  clientDocumentInvalidateKeys,
} from '../../utils/invalidate-workspace';

type Props = {
  clientId: string;
  adminPackDoc?: ClientDocument;
  otherDocs: ClientDocument[];
  deals: Deal[];
  canAdmin: boolean;
  hasProposal: boolean;
};

export function ClientAdminPanel({
  clientId,
  adminPackDoc,
  otherDocs,
  deals,
  canAdmin,
  hasProposal,
}: Props) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [teamNotes, setTeamNotes] = useState('');

  const primaryDeal = deals[0];

  const invalidate = () => {
    invalidateClientWorkspace(queryClient, clientId);
  };

  const packMut = useTrackedAiMutation(
    'Admin pack',
    (additionalContext?: string) =>
      generateClientAdminPack(clientId, {
        teamNotes: teamNotes.trim() || undefined,
        additionalContext: additionalContext || undefined,
      }),
    invalidate,
  );

  const createMut = useMutation({
    mutationFn: () =>
      createClientDocument(clientId, {
        slot: 'ADMIN',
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

  if (!canAdmin) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="text-lg font-semibold text-mm-text">07 Admin</h2>
        <p className="mt-2 text-sm text-mm-muted">
          Mark this engagement <strong>Won</strong> to manage contracts, SOWs, and
          invoices here.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      {primaryDeal && (
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="mb-2 text-lg font-semibold text-mm-text">Deal context</h2>
          <p className="text-sm text-mm-text">{primaryDeal.title}</p>
          <p className="mt-1 text-sm text-mm-muted">
            {formatDealCurrency(primaryDeal.value)} ·{' '}
            {DEAL_STAGE_LABELS[primaryDeal.stage]}
          </p>
        </section>
      )}

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">Admin pack (AI)</h2>
        <p className="mb-4 text-sm text-mm-muted">
          SOW checklist, invoice schedule, and internal handoff — seeded from the
          won proposal.
        </p>

        <div className="mb-4 space-y-3">
          <textarea
            rows={3}
            placeholder="Optional team notes — billing terms, signatories, PO details…"
            value={teamNotes}
            onChange={(e) => setTeamNotes(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="button"
            disabled={packMut.isPending || !hasProposal}
            onClick={() => packMut.mutate(undefined)}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {packMut.isPending
              ? 'Generating…'
              : adminPackDoc
                ? 'Regenerate admin pack'
                : 'Generate admin pack'}
          </button>
          {!hasProposal && (
            <p className="text-sm text-amber-700">
              Generate a proposal on the Proposal tab first.
            </p>
          )}
          {packMut.isError && (
            <p className="text-sm text-red-600">
              Failed to generate admin pack. Try again.
            </p>
          )}
        </div>

        {adminPackDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">{adminPackDoc.title}</p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated {new Date(adminPackDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={adminPackDoc}
              downloadLabel="Download admin pack"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            <RegeneratePanel
              hasExisting
              isPending={packMut.isPending}
              onRegenerate={(additionalContext) => packMut.mutate(additionalContext)}
            />
          </>
        ) : (
          <p className="text-sm text-mm-muted">No admin pack yet.</p>
        )}
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-2 text-lg font-semibold text-mm-text">Other admin docs</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Contracts, signed SOWs, invoice copies, and internal notes.
        </p>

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
                  downloadLabel="Download document"
                  invalidateKeys={clientDocumentInvalidateKeys(clientId)}
                />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6">
          <ClientAttachmentsPanel
            clientId={clientId}
            slot="ADMIN"
            title="Files"
            description="Upload signed contracts, SOWs, invoices (PDF, DOCX, TXT, XLSX)."
            accept=".pdf,.docx,.txt,.xlsx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            showIncludeInAi={false}
          />
        </div>
      </section>
    </div>
  );
}