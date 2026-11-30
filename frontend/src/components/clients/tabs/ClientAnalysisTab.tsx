import type { UseMutationResult } from '@tanstack/react-query';
import { EditableDocument } from '../../documents/EditableDocument';
import { RegeneratePanel } from '../../documents/RegeneratePanel';
import type { ClientDocument } from '../../../types/document';
import { clientDocumentInvalidateKeys } from '../../../utils/invalidate-workspace';
import type { Tab } from '../client-detail.types';

type AnalysisMutVars = {
  meetingDocumentId?: string;
  meetingSummary?: string;
  meetingTitle?: string;
  additionalContext?: string;
};

type Props = {
  clientId: string;
  dossier?: ClientDocument;
  meetingDocs: ClientDocument[];
  analysisDoc?: ClientDocument;
  analysisMut: UseMutationResult<unknown, Error, AnalysisMutVars | undefined, unknown>;
  selectTab: (tab: Tab) => void;
};

export function ClientAnalysisTab({
  clientId,
  dossier,
  meetingDocs,
  analysisDoc,
  analysisMut,
  selectTab,
}: Props) {
  function getLatestMeeting() {
    return [...meetingDocs]
      .filter((d) => d.contentMarkdown?.trim())
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0];
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="mb-4 text-lg font-semibold text-mm-text">Situational analysis</h2>
        <p className="mb-4 text-sm text-mm-muted">
          Internal situational read — synthesizes research and discovery meeting notes into
          01_Analysis.
        </p>

        {!analysisDoc && (
          <div className="mb-4 space-y-3">
            <button
              type="button"
              disabled={analysisMut.isPending || !dossier || meetingDocs.length === 0}
              onClick={() => {
                const latestMeeting = getLatestMeeting();
                analysisMut.mutate(
                  latestMeeting ? { meetingDocumentId: latestMeeting.id } : undefined,
                );
              }}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {analysisMut.isPending ? 'Generating…' : 'Generate situational analysis'}
            </button>
            {!dossier && (
              <p className="text-sm text-mm-muted">
                Research dossier required — promote from lead or add under Source.
              </p>
            )}
            {dossier && meetingDocs.length === 0 && (
              <p className="text-sm text-mm-muted">
                Add meeting notes on the{' '}
                <button
                  type="button"
                  onClick={() => selectTab('meetings')}
                  className="font-medium text-blue-700 hover:underline"
                >
                  Meetings
                </button>{' '}
                tab first.
              </p>
            )}
          </div>
        )}

        {analysisMut.isError && (
          <p className="mb-4 text-sm text-red-600">Failed to generate analysis. Try again.</p>
        )}

        {analysisDoc ? (
          <>
            <p className="mb-2 text-sm font-medium text-mm-text">{analysisDoc.title}</p>
            <p className="mb-4 text-xs text-neutral-400">
              Updated {new Date(analysisDoc.updatedAt).toLocaleString()}
            </p>
            <EditableDocument
              doc={analysisDoc}
              downloadLabel="Download analysis"
              invalidateKeys={clientDocumentInvalidateKeys(clientId)}
            />
            <RegeneratePanel
              hasExisting
              isPending={analysisMut.isPending}
              onRegenerate={(additionalContext) => {
                const latestMeeting = getLatestMeeting();
                analysisMut.mutate({
                  meetingDocumentId: latestMeeting?.id,
                  additionalContext: additionalContext || undefined,
                });
              }}
            />
          </>
        ) : (
          <p className="text-sm text-mm-muted">
            No analysis yet. Requires a research dossier and at least one meeting note.
          </p>
        )}
      </section>
    </div>
  );
}
