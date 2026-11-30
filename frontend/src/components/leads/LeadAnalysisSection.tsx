import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { UseMutationResult } from '@tanstack/react-query';
import type { LeadDetail as LeadDetailType } from '../../types/lead';
import { EditableDiscoveryAnalysis } from '../documents/EditableDiscoveryAnalysis';
import { RegeneratePanel } from '../documents/RegeneratePanel';
import { leadDocumentInvalidateKeys } from '../../utils/invalidate-workspace';
import { ActionButton, Section } from './lead-detail.shared';

type AnalysisVars = {
  meetingSummary?: string;
  meetingTitle?: string;
  additionalContext?: string;
};

type Props = {
  lead: LeadDetailType;
  leadId: string;
  savedMeetings: LeadDetailType['meetings'];
  latestAnalysis: LeadDetailType['meetings'][number]['analysis'] | undefined;
  analysisMut: UseMutationResult<unknown, Error, AnalysisVars | undefined, unknown>;
};

export function LeadAnalysisSection({
  lead,
  leadId,
  savedMeetings,
  latestAnalysis,
  analysisMut,
}: Props) {
  const [analysisMeetingTitle, setAnalysisMeetingTitle] = useState('');
  const [analysisMeetingSummary, setAnalysisMeetingSummary] = useState('');

  useEffect(() => {
    if (analysisMut.isSuccess) {
      setAnalysisMeetingTitle('');
      setAnalysisMeetingSummary('');
    }
  }, [analysisMut.isSuccess]);

  return (
    <Section title="Situational analysis (01 Analysis)">
      <p className="mb-4 text-sm text-mm-muted">
        Internal situational read — generate when you want a formal analysis.
        Uses the research dossier plus meeting notes.
      </p>

      {!latestAnalysis && (
        <div className="mb-4 space-y-3">
          <input
            placeholder="Meeting title (optional)"
            value={analysisMeetingTitle}
            onChange={(e) => setAnalysisMeetingTitle(e.target.value)}
            className="w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <textarea
            rows={8}
            placeholder="Paste meeting notes, or leave empty to use latest saved meeting…"
            value={analysisMeetingSummary}
            onChange={(e) => setAnalysisMeetingSummary(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <ActionButton
            onClick={() =>
              analysisMut.mutate({
                meetingSummary: analysisMeetingSummary.trim() || undefined,
                meetingTitle: analysisMeetingTitle || undefined,
              })
            }
            disabled={
              analysisMut.isPending ||
              (!analysisMeetingSummary.trim() && savedMeetings.length === 0)
            }
          >
            {analysisMut.isPending ? 'Generating…' : 'Generate situational analysis'}
          </ActionButton>
        </div>
      )}

      {latestAnalysis ? (
        <>
          <EditableDiscoveryAnalysis
            analysis={latestAnalysis}
            invalidateKeys={leadId ? leadDocumentInvalidateKeys(leadId) : []}
          />
          <RegeneratePanel
            hasExisting
            isPending={analysisMut.isPending}
            onRegenerate={(additionalContext) =>
              analysisMut.mutate({ additionalContext })
            }
          />
        </>
      ) : (
        <p className="text-sm text-mm-muted">
          No analysis yet. Add meeting notes below or in Discovery call, then generate.
        </p>
      )}

      {lead.clientId && latestAnalysis && (
        <p className="mt-4 text-sm text-mm-muted">
          Also on{' '}
          <Link
            to={`/clients/${lead.clientId}?tab=analysis`}
            className="font-medium text-blue-700 hover:underline"
          >
            client → Analysis
          </Link>
        </p>
      )}
    </Section>
  );
}
