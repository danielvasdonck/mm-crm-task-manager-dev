import type { UseMutationResult } from '@tanstack/react-query';
import { getClientProposalContext } from '../../../api/ai-context';
import { AiContextInspector } from '../../AiContextInspector';
import { EditableDocument } from '../../documents/EditableDocument';
import { RegeneratePanel } from '../../documents/RegeneratePanel';
import type { ClientDocument } from '../../../types/document';
import { clientDocumentInvalidateKeys } from '../../../utils/invalidate-workspace';

type Props = {
  clientId: string;
  dossier?: ClientDocument;
  proposalDoc?: ClientDocument;
  proposalMut: UseMutationResult<
    unknown,
    Error,
    { scopeNotes?: string; additionalContext?: string } | undefined,
    unknown
  >;
  scopeNotes: string;
  setScopeNotes: (value: string) => void;
  proposalAdditionalContext: string;
  setProposalAdditionalContext: (value: string) => void;
};

export function ClientProposalTab({
  clientId,
  dossier,
  proposalDoc,
  proposalMut,
  scopeNotes,
  setScopeNotes,
  proposalAdditionalContext,
  setProposalAdditionalContext,
}: Props) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Generate proposal draft</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Uses the research dossier, meeting notes, follow-up questions, and scoping brief from
          Strategy. Add team notes below for scope or pricing guidance.
        </p>
        <AiContextInspector
          queryKey={['proposal-context', clientId, scopeNotes, proposalAdditionalContext]}
          queryFn={() =>
            getClientProposalContext(clientId, {
              scopeNotes: scopeNotes || undefined,
              additionalContext: proposalAdditionalContext || undefined,
            })
          }
        />
        <div className="space-y-3">
          <textarea
            rows={4}
            placeholder="Optional scope notes — budget range, deliverables, timeline hints…"
            value={scopeNotes}
            onChange={(e) => setScopeNotes(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <button
            type="button"
            disabled={proposalMut.isPending || !dossier}
            onClick={() => proposalMut.mutate(undefined)}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {proposalMut.isPending ? 'Generating…' : 'Generate proposal draft'}
          </button>
          {!dossier && (
            <p className="text-sm text-amber-700">
              Research dossier required — check the Source tab or promote from the linked lead.
            </p>
          )}
          {proposalMut.isError && (
            <p className="text-sm text-red-600">Failed to generate proposal. Try again.</p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Proposal draft</h2>
        {proposalDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">{proposalDoc.title}</p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated {new Date(proposalDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={proposalDoc}
              downloadLabel="Download proposal"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            <RegeneratePanel
              hasExisting
              isPending={proposalMut.isPending}
              onRegenerate={(additionalContext) =>
                proposalMut.mutate({ additionalContext })
              }
              onContextChange={setProposalAdditionalContext}
            />
          </>
        ) : (
          <p className="text-sm text-mm-muted">
            No proposal yet. Generate a draft above — it saves here for review before sending
            to the client.
          </p>
        )}
      </section>
    </div>
  );
}
