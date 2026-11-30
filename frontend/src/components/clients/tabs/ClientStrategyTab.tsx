import type { UseMutationResult } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { EditableDocument } from '../../documents/EditableDocument';
import { RegeneratePanel } from '../../documents/RegeneratePanel';
import type { SourceLeadSummary } from '../../../types/client';
import type { ClientDocument } from '../../../types/document';
import { clientDocumentInvalidateKeys } from '../../../utils/invalidate-workspace';
import type { Tab } from '../client-detail.types';

type FollowUpMutVars = { meetingDocumentId?: string; additionalContext?: string };

type Props = {
  clientId: string;
  dossier?: ClientDocument;
  meetingDocs: ClientDocument[];
  followUpDoc?: ClientDocument;
  scopingDoc?: ClientDocument;
  sourceLead?: SourceLeadSummary | null;
  followUpMut: UseMutationResult<unknown, Error, FollowUpMutVars, unknown>;
  scopingMut: UseMutationResult<
    unknown,
    Error,
    { teamNotes?: string; additionalContext?: string } | undefined,
    unknown
  >;
  teamNotes: string;
  setTeamNotes: (value: string) => void;
  selectTab: (tab: Tab) => void;
};

export function ClientStrategyTab({
  clientId,
  dossier,
  meetingDocs,
  followUpDoc,
  scopingDoc,
  sourceLead,
  followUpMut,
  scopingMut,
  teamNotes,
  setTeamNotes,
  selectTab,
}: Props) {
  function getLatestMeeting() {
    return [...meetingDocs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0];
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Follow-up questions</h2>
        {followUpDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">{followUpDoc.title}</p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated {new Date(followUpDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={followUpDoc}
              downloadLabel="Download follow-up questions"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            {meetingDocs.length > 0 && (
              <RegeneratePanel
                hasExisting
                isPending={followUpMut.isPending}
                onRegenerate={(additionalContext) => {
                  const latestMeeting = getLatestMeeting();
                  followUpMut.mutate({
                    meetingDocumentId: latestMeeting.id,
                    additionalContext: additionalContext || undefined,
                  });
                }}
              />
            )}
          </>
        ) : (
          <div className="space-y-3 text-sm text-mm-muted">
            <p>No follow-up questions yet.</p>
            {meetingDocs.length > 0 && dossier && (
              <button
                type="button"
                disabled={followUpMut.isPending}
                onClick={() => {
                  const latestMeeting = getLatestMeeting();
                  followUpMut.mutate({ meetingDocumentId: latestMeeting.id });
                }}
                className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {followUpMut.isPending
                  ? 'Generating…'
                  : 'Generate follow-up from latest meeting'}
              </button>
            )}
            <p>
              Save meeting notes on the{' '}
              <button
                type="button"
                onClick={() => selectTab('meetings')}
                className="font-medium text-blue-700 hover:underline"
              >
                Meetings
              </button>{' '}
              tab, then generate questions from a saved note.
            </p>
            {sourceLead && (
              <p>
                Or generate from the{' '}
                <Link
                  to={`/leads/${sourceLead.id}`}
                  className="font-medium text-blue-700 hover:underline"
                >
                  linked lead
                </Link>
                .
              </p>
            )}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Scoping brief</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Internal strategy doc — engagement shape, scope boundaries, and open questions before
          the proposal.
        </p>

        <div className="mb-4 space-y-3">
          <textarea
            rows={3}
            placeholder="Optional team notes — budget hints, preferred engagement model…"
            value={teamNotes}
            onChange={(e) => setTeamNotes(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          {!scopingDoc && (
            <>
              <button
                type="button"
                disabled={scopingMut.isPending || !dossier}
                onClick={() => scopingMut.mutate(undefined)}
                className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {scopingMut.isPending ? 'Generating…' : 'Generate scoping brief'}
              </button>
              {!dossier && (
                <p className="text-sm text-amber-700">
                  Research dossier required — check the Source tab or promote from the linked
                  lead.
                </p>
              )}
            </>
          )}
          {scopingMut.isError && (
            <p className="text-sm text-red-600">Failed to generate scoping brief. Try again.</p>
          )}
        </div>

        {scopingDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">{scopingDoc.title}</p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated {new Date(scopingDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={scopingDoc}
              downloadLabel="Download scoping brief"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            <RegeneratePanel
              hasExisting
              isPending={scopingMut.isPending}
              onRegenerate={(additionalContext) =>
                scopingMut.mutate({ additionalContext })
              }
            />
          </>
        ) : (
          <p className="text-sm text-mm-muted">
            No scoping brief yet. Add follow-up questions and meeting notes first for better
            output.
          </p>
        )}
      </section>
    </div>
  );
}
