import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getLead,
  structureLeadIntake,
  type IntakeStructureResult,
} from '../../api/leads';
import { getLeadPlaybook } from '../../api/playbook';
import { LeadAttachmentsPanel } from '../../components/LeadAttachmentsPanel';
import { InteractionLog } from '../../components/InteractionLog';
import { DuplicateLeadBanner } from '../../components/DuplicateLeadBanner';
import { PlaybookPanel } from '../../components/PlaybookPanel';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { LeadStepper } from '../../components/leads/LeadStepper';
import { IntakeReadView, IntakeEditForm } from '../../components/leads/LeadIntakePanel';
import { LeadNextActionCard } from '../../components/leads/LeadNextActionCard';
import { LeadResearchSection } from '../../components/leads/LeadResearchSection';
import { LeadAnalysisSection } from '../../components/leads/LeadAnalysisSection';
import { LeadDiscoverySection } from '../../components/leads/LeadDiscoverySection';
import { LeadTeamPanel } from '../../components/leads/LeadTeamPanel';
import { AssignedTasksPanel } from '../../components/tasks/AssignedTasksPanel';
import { IntakeRiskBanner } from '../../components/leads/IntakeRiskBanner';
import { ResearchRiskBanner } from '../../components/ResearchRiskBanner';
import { ActionButton, Section } from '../../components/leads/lead-detail.shared';
import { useLeadMutations } from '../../hooks/useLeadMutations';
import { useToast } from '../../contexts/ToastContext';
import { useAiJob } from '../../contexts/AiJobContext';
import { formatLeadPipelineLabel } from '../../types/lead';
import type { LeadActivity } from '../../types/lead';
import { isIntakeComplete } from '../../utils/lead-intake-status';
import { invalidateLeadWorkspace } from '../../utils/invalidate-workspace';
import type { PlaybookActionType } from '../../types/playbook';

type IntakePreview = Pick<
  IntakeStructureResult['structure'],
  'preliminaryRisk' | 'preliminaryRiskSummary' | 'intakeFlags'
>;

function intakePreviewFromActivities(
  activities: LeadActivity[],
): IntakePreview | null {
  const act = activities.find((a) => a.title === 'Intake structured');
  if (!act) return null;

  const meta = act.metadata as Record<string, unknown> | null;
  const risk = meta?.preliminaryRisk;
  if (risk !== 'clear' && risk !== 'review' && risk !== 'spam') return null;

  return {
    preliminaryRisk: risk,
    preliminaryRiskSummary:
      act.description?.trim() || 'Intake structured — review flags.',
    intakeFlags: Array.isArray(meta?.intakeFlags)
      ? meta.intakeFlags.map(String)
      : [],
  };
}

export default function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { runTrackedJob } = useAiJob();

  const [editingIntake, setEditingIntake] = useState(false);
  const [intakePreview, setIntakePreview] = useState<IntakePreview | null>(null);

  const { data: lead, isLoading, error } = useQuery({
    queryKey: ['lead', id],
    queryFn: () => getLead(id!),
    enabled: !!id,
  });

  const { data: playbook } = useQuery({
    queryKey: ['lead-playbook', id],
    queryFn: () => getLeadPlaybook(id!),
    enabled: !!id,
  });

  const mutations = useLeadMutations({
    leadId: id ?? '',
    onIntakeSaved: () => setEditingIntake(false),
  });

  const structureIntakeMut = useMutation({
    mutationFn: () =>
      runTrackedJob('Intake structuring', () => structureLeadIntake(id!)),
    onSuccess: (data) => {
      invalidateLeadWorkspace(queryClient, id!);
      setIntakePreview({
        preliminaryRisk: data.structure.preliminaryRisk,
        preliminaryRiskSummary: data.structure.preliminaryRiskSummary,
        intakeFlags: data.structure.intakeFlags,
      });
      setEditingIntake(true);
      showToast('Intake structured — review and save', 'success');
    },
    onError: (err) =>
      showToast(
        err instanceof Error ? err.message : 'Intake structuring failed',
        'error',
      ),
  });

  useEffect(() => {
    if (!lead) return;
    if (lead.pipelineStage === 'LEAD' && !isIntakeComplete(lead)) {
      setEditingIntake(true);
    }
  }, [lead?.id]);

  useEffect(() => {
    if (!lead) return;
    const fromActivities = intakePreviewFromActivities(lead.activities);
    if (fromActivities) setIntakePreview(fromActivities);
  }, [lead?.id, lead?.activities]);

  function handlePlaybookAction(actionType: PlaybookActionType) {
    switch (actionType) {
      case 'complete_intake':
        setEditingIntake(true);
        break;
      case 'accept_lead':
        mutations.approveMut.mutate();
        break;
      case 'generate_research':
        mutations.genResearchMut.mutate(undefined);
        break;
      case 'approve_research':
        mutations.approveResearchMut.mutate();
        break;
      case 'promote_lead':
        mutations.promoteMut.mutate();
        break;
      default:
        break;
    }
  }

  const hasIntakeText = useMemo(() => {
    if (!lead) return false;
    return !!(
      lead.summary?.trim() ||
      lead.companyName?.trim() ||
      lead.contactName?.trim()
    );
  }, [lead]);

  if (isLoading) return <p className="text-mm-muted">Loading lead…</p>;
  if (error || !lead || !id) return <p className="text-red-600">Lead not found.</p>;

  const primaryContact = lead.client?.contacts?.find((c) => c.isPrimary);
  const canEditIntake =
    lead.pipelineStage !== 'ARCHIVED' && lead.pipelineStage !== 'CLIENT';
  const savedMeetings = lead.meetings.filter((m) => m.transcript?.trim());
  const savedQuestionnaires = lead.questionnaires;
  const latestAnalysis = lead.meetings.find((m) => m.analysis?.rawAnalysis)?.analysis;
  const canGenerateQuestionnaire =
    !!lead.researchBrief && lead.meetings.some((m) => m.analysis);

  return (
    <div className="space-y-6">
      {lead.possibleDuplicates && lead.possibleDuplicates.length > 0 && (
        <DuplicateLeadBanner duplicates={lead.possibleDuplicates} />
      )}

      <div>
        <Link to="/leads" className="text-sm text-mm-muted hover:text-mm-text">
          ← Back to leads
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-mm-text">{lead.companyName}</h1>
            <p className="mt-1 text-mm-muted">
              {lead.contactName} · {lead.email}
              {lead.leadScore != null && (
                <span className="text-mm-muted"> · Score {lead.leadScore}</span>
              )}
            </p>
          </div>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-sm font-medium text-neutral-700">
            {formatLeadPipelineLabel(lead)}
          </span>
        </div>
        <div className="mt-4">
          <LeadStepper lead={lead} />
        </div>
      </div>

      {playbook && (
        <PlaybookPanel playbook={playbook} onAction={handlePlaybookAction} />
      )}

      {!lead.researchBrief && intakePreview && (
        <div className="space-y-2">
          <IntakeRiskBanner
            risk={intakePreview.preliminaryRisk}
            summary={intakePreview.preliminaryRiskSummary}
            flags={intakePreview.intakeFlags}
          />
          {intakePreview.preliminaryRisk === 'spam' && (
            <div className="flex justify-end">
              <ActionButton
                variant="danger"
                onClick={() => mutations.spamMut.mutate()}
                disabled={mutations.spamMut.isPending}
              >
                {mutations.spamMut.isPending ? 'Archiving…' : 'Mark spam'}
              </ActionButton>
            </div>
          )}
        </div>
      )}

      {lead.researchBrief && (
        <ResearchRiskBanner
          brief={lead.researchBrief}
          onMarkSpam={() => mutations.spamMut.mutate()}
          markSpamPending={mutations.spamMut.isPending}
        />
      )}

      <LeadNextActionCard
        lead={lead}
        onAccept={() => mutations.approveMut.mutate()}
        onDisqualify={() => mutations.disqualifyMut.mutate()}
        onMarkSpam={() => mutations.spamMut.mutate()}
        onGenerate={() => mutations.genResearchMut.mutate(undefined)}
        onApproveResearch={() => mutations.approveResearchMut.mutate()}
        onPromote={() => mutations.promoteMut.mutate()}
        pending={{
          accept: mutations.approveMut.isPending,
          disqualify: mutations.disqualifyMut.isPending,
          spam: mutations.spamMut.isPending,
          generate: mutations.genResearchMut.isPending,
          approveResearch: mutations.approveResearchMut.isPending,
          promote: mutations.promoteMut.isPending,
        }}
      />

      <ErrorBoundary>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Section
              title="Intake"
              action={
                canEditIntake ? (
                  <div className="flex flex-wrap gap-2">
                    {!editingIntake && (
                      <ActionButton
                        variant="secondary"
                        onClick={() => setEditingIntake(true)}
                      >
                        Edit intake
                      </ActionButton>
                    )}
                    <ActionButton
                      onClick={() => structureIntakeMut.mutate()}
                      disabled={structureIntakeMut.isPending || !hasIntakeText}
                    >
                      {structureIntakeMut.isPending
                        ? 'Structuring…'
                        : 'Structure with AI'}
                    </ActionButton>
                  </div>
                ) : null
              }
            >
              {editingIntake ? (
                <IntakeEditForm
                  lead={lead}
                  pending={mutations.updateLeadMut.isPending}
                  error={mutations.updateLeadMut.isError}
                  requireWebsite={lead.pipelineStage === 'LEAD'}
                  onCancel={() => setEditingIntake(false)}
                  onSave={(data) => mutations.updateLeadMut.mutate(data)}
                />
              ) : (
                <IntakeReadView
                  companyName={lead.companyName}
                  contactName={lead.contactName}
                  email={lead.email}
                  phone={lead.phone}
                  website={lead.website}
                  source={lead.source}
                  summary={lead.summary}
                />
              )}
            </Section>

            <LeadAttachmentsPanel leadId={lead.id} />

            <LeadResearchSection
              lead={lead}
              leadId={id}
              genResearchMut={mutations.genResearchMut}
            />

            {lead.researchBrief && (
              <LeadAnalysisSection
                lead={lead}
                leadId={id}
                savedMeetings={savedMeetings}
                latestAnalysis={latestAnalysis}
                analysisMut={mutations.analysisMut}
              />
            )}

            {lead.researchBrief && (
              <LeadDiscoverySection
                lead={lead}
                savedMeetings={savedMeetings}
                savedQuestionnaires={savedQuestionnaires}
                canGenerateQuestionnaire={canGenerateQuestionnaire}
                followUpMut={mutations.followUpMut}
              />
            )}

            <AssignedTasksPanel entityType="LEAD" leadId={lead.id} />

            <Section title="Timeline">
              <InteractionLog activities={lead.activities} />
            </Section>
          </div>

          <aside className="space-y-6">
            <LeadTeamPanel leadId={lead.id} />

            {lead.pipelineStage === 'CLIENT' && lead.client && (
              <Section title="Client">
                <p className="font-medium text-mm-text">{lead.client.name}</p>
                {primaryContact && (
                  <p className="mt-1 text-sm text-mm-muted">
                    {primaryContact.firstName} {primaryContact.lastName}
                    {primaryContact.email ? ` · ${primaryContact.email}` : ''}
                  </p>
                )}
                {lead.client.website && (
                  <a
                    href={lead.client.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 block text-sm text-blue-600 hover:underline"
                  >
                    {lead.client.website}
                  </a>
                )}
                <Link
                  to={`/clients/${lead.client.id}`}
                  className="mt-4 inline-block text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline"
                >
                  Open client record →
                </Link>
              </Section>
            )}

            <Section title="Meta">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-mm-muted">Pipeline stage</dt>
                  <dd className="text-mm-text">{formatLeadPipelineLabel(lead)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-mm-muted">Created</dt>
                  <dd className="text-mm-text">
                    {new Date(lead.createdAt).toLocaleString()}
                  </dd>
                </div>
                {lead.acceptedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-mm-muted">Accepted</dt>
                    <dd className="text-mm-text">
                      {new Date(lead.acceptedAt).toLocaleString()}
                    </dd>
                  </div>
                )}
                {lead.promotedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-mm-muted">Promoted</dt>
                    <dd className="text-mm-text">
                      {new Date(lead.promotedAt).toLocaleString()}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-mm-muted">Score</dt>
                  <dd className="text-mm-text">{lead.leadScore ?? '—'}</dd>
                </div>
              </dl>
            </Section>
          </aside>
        </div>
      </ErrorBoundary>
    </div>
  );
}