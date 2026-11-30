import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { UseMutationResult } from '@tanstack/react-query';
import type { LeadDetail as LeadDetailType } from '../../types/lead';
import { EditableQuestionnaire } from '../documents/EditableQuestionnaire';
import { RegeneratePanel } from '../documents/RegeneratePanel';
import { QuestionnaireActions } from '../QuestionnaireActions';
import { QuestionnaireResponsesPanel } from '../QuestionnaireResponsesPanel';
import { MeetingTasksPanel } from '../tasks/MeetingTasksPanel';
import { ActionButton, Section } from './lead-detail.shared';

type FollowUpVars = {
  meetingSummary?: string;
  meetingTitle?: string;
  additionalContext?: string;
};

type Props = {
  lead: LeadDetailType;
  savedMeetings: LeadDetailType['meetings'];
  savedQuestionnaires: LeadDetailType['questionnaires'];
  canGenerateQuestionnaire: boolean;
  followUpMut: UseMutationResult<unknown, Error, FollowUpVars | undefined, unknown>;
};

export function LeadDiscoverySection({
  lead,
  savedMeetings,
  savedQuestionnaires,
  canGenerateQuestionnaire,
  followUpMut,
}: Props) {
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingSummary, setMeetingSummary] = useState('');

  useEffect(() => {
    if (followUpMut.isSuccess) {
      setMeetingTitle('');
      setMeetingSummary('');
    }
  }, [followUpMut.isSuccess]);

  return (
    <Section title="Discovery call">
      <p className="mb-4 text-sm text-mm-muted">
        Paste your Gemini meeting summary. We&apos;ll combine it with the research dossier
        and generate follow-up questions. Meeting notes and questions are saved on this
        lead{lead.clientId ? ' and on the client record' : ''}.
      </p>
      <div className="space-y-3">
        <input
          placeholder="Meeting title (optional)"
          value={meetingTitle}
          onChange={(e) => setMeetingTitle(e.target.value)}
          className="w-full rounded-lg border border-mm-border px-3 py-2 text-sm"
        />
        <textarea
          required
          rows={10}
          placeholder="Paste Gemini summary…"
          value={meetingSummary}
          onChange={(e) => setMeetingSummary(e.target.value)}
          className="w-full rounded-lg border border-mm-border p-3 text-sm"
        />
        <ActionButton
          onClick={() =>
            followUpMut.mutate({
              meetingSummary: meetingSummary.trim(),
              meetingTitle: meetingTitle || undefined,
            })
          }
          disabled={followUpMut.isPending || !meetingSummary.trim()}
        >
          {followUpMut.isPending ? 'Generating…' : 'Generate follow-up questions'}
        </ActionButton>
        {(savedMeetings.length > 0 || savedQuestionnaires.length > 0) && (
          <RegeneratePanel
            hasExisting={savedQuestionnaires.length > 0}
            isPending={followUpMut.isPending}
            onRegenerate={(additionalContext) =>
              followUpMut.mutate({ additionalContext })
            }
          />
        )}
        {lead.clientId && (
          <p className="text-sm text-mm-muted">
            Saved to{' '}
            <Link
              to={`/clients/${lead.clientId}?tab=strategy`}
              className="font-medium text-blue-700 hover:underline"
            >
              client workspace → Strategy
            </Link>
          </p>
        )}
      </div>

      <div className="mt-6 border-t border-mm-border pt-6">
        <h3 className="mb-2 text-sm font-semibold text-mm-text">
          Diagnostic questionnaire
        </h3>
        <p className="mb-3 text-sm text-mm-muted">
          Formal post-analysis questionnaire for the next client conversation.
          Sending is manual until Gmail outbound is enabled.
        </p>
        <QuestionnaireActions
          leadId={lead.id}
          questionnaire={savedQuestionnaires[0]}
          canGenerate={canGenerateQuestionnaire}
        />
      </div>

      {savedMeetings.length > 0 && (
        <div className="mt-6 border-t border-mm-border pt-6">
          <h3 className="mb-3 text-sm font-semibold text-mm-text">Saved meeting notes</h3>
          <ul className="space-y-4">
            {savedMeetings.map((meeting) => (
              <li key={meeting.id}>
                <p className="font-medium text-mm-text">{meeting.title}</p>
                <p className="text-xs text-neutral-400">
                  {meeting.completedAt
                    ? new Date(meeting.completedAt).toLocaleString()
                    : new Date(meeting.createdAt).toLocaleString()}
                </p>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-mm-border bg-mm-bg p-3 text-sm text-neutral-700">
                  {meeting.transcript}
                </pre>
                <MeetingTasksPanel
                  leadId={lead.id}
                  meetingId={meeting.id}
                  meetingTitle={meeting.title}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {savedQuestionnaires.length > 0 && (
        <div className="mt-6 border-t border-mm-border pt-6">
          <h3 className="mb-3 text-sm font-semibold text-mm-text">Follow-up questions</h3>
          <ul className="space-y-6">
            {savedQuestionnaires.map((q) => (
              <li key={q.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-mm-text">{q.title}</p>
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-neutral-600">
                    {q.status}
                  </span>
                </div>
                <p className="text-xs text-neutral-400">
                  {new Date(q.createdAt).toLocaleString()}
                </p>
                <div className="mt-2">
                  <EditableQuestionnaire leadId={lead.id} questionnaire={q} />
                  <QuestionnaireResponsesPanel leadId={lead.id} questionnaire={q} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
