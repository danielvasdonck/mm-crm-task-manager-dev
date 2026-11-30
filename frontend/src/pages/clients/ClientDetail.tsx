import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getClientAttachments } from '../../api/attachments';
import { getClient } from '../../api/clients';
import { getClientActivities } from '../../api/timeline';
import { getClientPlaybook } from '../../api/playbook';
import { ClientAdminPanel } from '../../components/clients/ClientAdminPanel';
import { ClientReportingPanel } from '../../components/clients/ClientReportingPanel';
import { ClientWorkPanel } from '../../components/clients/ClientWorkPanel';
import { ExportReportsMenu } from '../../components/clients/ExportReportsMenu';
import { PlaybookPanel } from '../../components/PlaybookPanel';
import { AssignedTasksPanel } from '../../components/tasks/AssignedTasksPanel';
import { TabBar } from '../../components/ui/TabBar';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import {
  CLIENT_TABS,
  VALID_CLIENT_TABS,
  type Tab,
} from '../../components/clients/client-detail.types';
import { ClientOverviewTab } from '../../components/clients/tabs/ClientOverviewTab';
import { ClientActivityTab } from '../../components/clients/tabs/ClientActivityTab';
import { ClientSourceTab } from '../../components/clients/tabs/ClientSourceTab';
import { ClientAnalysisTab } from '../../components/clients/tabs/ClientAnalysisTab';
import { ClientStrategyTab } from '../../components/clients/tabs/ClientStrategyTab';
import { ClientMeetingsTab } from '../../components/clients/tabs/ClientMeetingsTab';
import { ClientProposalTab } from '../../components/clients/tabs/ClientProposalTab';
import { ClientContactsTab } from '../../components/clients/tabs/ClientContactsTab';
import { ClientIntelligenceTab } from '../../components/clients/tabs/ClientIntelligenceTab';
import { useClientWorkspace } from '../../hooks/useClientWorkspace';
import { useClientMutations } from '../../hooks/useClientMutations';
import {
  computeClientWorkspaceStatus,
  workspaceProgressLabel,
} from '../../utils/client-workspace-status';
import { CLIENT_ENGAGEMENT_LABELS } from '../../types/client';
import type { PlaybookActionType } from '../../types/playbook';
import { ClientKnowledgeChatTab } from '../../components/clients/tabs/ClientKnowledgeChatTab';


export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const initialTab: Tab =
    tabParam && VALID_CLIENT_TABS.has(tabParam as Tab)
      ? (tabParam as Tab)
      : 'overview';
  const [tab, setTab] = useState<Tab>(initialTab);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingNotes, setMeetingNotes] = useState('');
  const [scopeNotes, setScopeNotes] = useState('');
  const [proposalAdditionalContext, setProposalAdditionalContext] = useState('');
  const [teamNotes, setTeamNotes] = useState('');
  const [generatingDocId, setGeneratingDocId] = useState<string | null>(null);

  useEffect(() => {
    if (tabParam && VALID_CLIENT_TABS.has(tabParam as Tab)) {
      setTab(tabParam as Tab);
    } else if (!tabParam) {
      setTab('overview');
    }
  }, [tabParam]);

  function selectTab(next: Tab) {
    setTab(next);
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
  }

  const { data: client, isLoading, error } = useQuery({
    queryKey: ['client', id],
    queryFn: () => getClient(id!),
    enabled: !!id,
  });

  const { data: sourceAttachments = [] } = useQuery({
    queryKey: ['client-attachments', id, 'SOURCE'],
    queryFn: () => getClientAttachments(id!, 'SOURCE'),
    enabled: !!id,
  });

  const { data: activities = [] } = useQuery({
    queryKey: ['client-activities', id],
    queryFn: () => getClientActivities(id!),
    enabled: !!id,
  });

  const { data: playbook } = useQuery({
    queryKey: ['client-playbook', id],
    queryFn: () => getClientPlaybook(id!),
    enabled: !!id,
  });

  const mutations = useClientMutations({
    clientId: id ?? '',
    selectTab,
  });

  const documents = client?.documents ?? [];
  const ws = useClientWorkspace(documents);

  if (isLoading) return <p className="text-mm-muted">Loading client…</p>;
  if (error || !client || !id) return <p className="text-red-600">Client not found.</p>;

  const contacts = client.contacts ?? [];
  const deals = client.deals ?? [];
  const canWork =
    client.engagementStage === 'WON' || client.engagementStage === 'CLOSED';
  const workspace = computeClientWorkspaceStatus(
    documents,
    sourceAttachments.length > 0 ? ['SOURCE'] : [],
  );
  const workspaceProgress = workspaceProgressLabel(workspace, client.engagementStage);
  const isProposalStage = client.engagementStage === 'PROPOSAL';

  function handlePlaybookAction(actionType: PlaybookActionType, actionTab?: string) {
    if (actionTab) selectTab(actionTab as Tab);

    switch (actionType) {
      case 'mark_won':
        mutations.engagementMut.mutate('WON');
        break;
      case 'generate_analysis':
        if (ws.dossier && ws.latestMeeting) {
          mutations.analysisMut.mutate({ meetingDocumentId: ws.latestMeeting.id });
        }
        break;
      case 'generate_follow_up':
        if (ws.latestMeeting) {
          mutations.followUpMut.mutate({ meetingDocumentId: ws.latestMeeting.id });
        }
        break;
      case 'generate_scoping':
        if (ws.dossier) mutations.scopingMut.mutate(undefined);
        break;
      case 'generate_proposal':
        if (ws.dossier) mutations.proposalMut.mutate(undefined);
        break;
      case 'generate_work_plan':
        mutations.workPlanMut.mutate(undefined);
        break;
      case 'generate_reporting':
        mutations.reportingMut.mutate(undefined);
        break;
      case 'generate_admin':
        mutations.adminPackMut.mutate(undefined);
        break;
      default:
        break;
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/clients" className="text-sm text-mm-muted hover:text-mm-text">
          ← Back to directory
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold text-mm-text">{client.name}</h1>
          <span
            className={`rounded-full px-3 py-1 text-sm ${
              client.engagementStage === 'WON'
                ? 'bg-green-100 text-green-800'
                : client.engagementStage === 'LOST'
                  ? 'bg-red-100 text-red-800'
                  : 'bg-stone-100 text-neutral-700'
            }`}
          >
            {CLIENT_ENGAGEMENT_LABELS[client.engagementStage]}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-mm-muted">
          <span>Industry: {client.industry ?? '—'}</span>
          {client.website && (
            <a
              href={client.website}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline"
            >
              {client.website}
            </a>
          )}
        </div>
        <ExportReportsMenu clientId={id} />
      </div>

      {playbook && (
        <PlaybookPanel playbook={playbook} onAction={handlePlaybookAction} />
      )}

      <AssignedTasksPanel entityType="CLIENT" clientId={id} />

      <TabBar<Tab>
        tabs={CLIENT_TABS.map((t) => ({
          id: t.id,
          label: t.label,
          suffix:
            t.id === 'analysis' && ws.analysisDoc
              ? '✓'
              : t.id === 'strategy' && (ws.followUpDoc || ws.scopingDoc)
                ? '✓'
                : t.id === 'proposal' && ws.proposalDoc
                  ? '✓'
                  : t.id === 'work' && ws.hasWork
                    ? '✓'
                    : t.id === 'activity' && activities.length > 0
                      ? `(${activities.length})`
                      : undefined,
        }))}
        active={tab}
        onChange={selectTab}
      />

      <ErrorBoundary>
        {tab === 'overview' && (
          <ClientOverviewTab
            clientId={id}
            client={client}
            workspace={workspace}
            deals={deals}
            activities={activities}
            workspaceProgress={workspaceProgress}
            isProposalStage={isProposalStage}
            engagementMut={mutations.engagementMut}
            selectTab={selectTab}
            analysisDoc={ws.analysisDoc}
            followUpDoc={ws.followUpDoc}
            scopingDoc={ws.scopingDoc}
            proposalDoc={ws.proposalDoc}
            hasWork={ws.hasWork}
            workDraftCount={ws.workDraftDocs.length}
            workFinalCount={ws.workFinalDocs.length}
          />
        )}

        {tab === 'activity' && (
          <ClientActivityTab
            activities={activities}
            sourceLead={client.sourceLead}
          />
        )}

        {tab === 'intelligence' && <ClientIntelligenceTab clientId={id} />}

        {tab === 'knowledge' && <ClientKnowledgeChatTab clientId={id} clientName={client.name} />}

        {tab === 'source' && (
          <ClientSourceTab
            clientId={id}
            dossier={ws.dossier}
            researchBrief={client.sourceLead?.researchBrief}
          />
        )}

        {tab === 'analysis' && (
          <ClientAnalysisTab
            clientId={id}
            dossier={ws.dossier}
            meetingDocs={ws.meetingDocs}
            analysisDoc={ws.analysisDoc}
            analysisMut={mutations.analysisMut}
            selectTab={selectTab}
          />
        )}

        {tab === 'strategy' && (
          <ClientStrategyTab
            clientId={id}
            dossier={ws.dossier}
            meetingDocs={ws.meetingDocs}
            followUpDoc={ws.followUpDoc}
            scopingDoc={ws.scopingDoc}
            sourceLead={client.sourceLead}
            followUpMut={mutations.followUpMut}
            scopingMut={mutations.scopingMut}
            teamNotes={teamNotes}
            setTeamNotes={setTeamNotes}
            selectTab={selectTab}
          />
        )}

        {tab === 'meetings' && (
          <ClientMeetingsTab
            clientId={id}
            meetingDocs={ws.meetingDocs}
            followUpDoc={ws.followUpDoc}
            dossier={ws.dossier}
            createMeetingMut={mutations.createMeetingMut}
            followUpMut={mutations.followUpMut}
            meetingTitle={meetingTitle}
            setMeetingTitle={setMeetingTitle}
            meetingNotes={meetingNotes}
            setMeetingNotes={setMeetingNotes}
            generatingDocId={generatingDocId}
            setGeneratingDocId={setGeneratingDocId}
            selectTab={selectTab}
          />
        )}

        {tab === 'proposal' && (
          <ClientProposalTab
            clientId={id}
            dossier={ws.dossier}
            proposalDoc={ws.proposalDoc}
            proposalMut={mutations.proposalMut}
            scopeNotes={scopeNotes}
            setScopeNotes={setScopeNotes}
            proposalAdditionalContext={proposalAdditionalContext}
            setProposalAdditionalContext={setProposalAdditionalContext}
          />
        )}

        {tab === 'work' && (
          <ClientWorkPanel
            clientId={id}
            workPlanDoc={ws.workPlanDoc}
            draftDocs={ws.workDraftDocs}
            finalDocs={ws.workFinalDocs}
            canWork={canWork}
            hasProposal={ws.hasProposalForAdmin}
          />
        )}

        {tab === 'reporting' && (
          <ClientReportingPanel
            clientId={id}
            reportingSummaryDoc={ws.reportingSummaryDoc}
            otherDocs={ws.otherReportingDocs}
            canReport={canWork}
            hasReportingInputs={ws.hasReportingInputs}
          />
        )}

        {tab === 'admin' && (
          <ClientAdminPanel
            clientId={id}
            adminPackDoc={ws.adminPackDoc}
            otherDocs={ws.otherAdminDocs}
            deals={deals}
            canAdmin={canWork}
            hasProposal={ws.hasProposalForAdmin}
          />
        )}

        {tab === 'contacts' && (
          <ClientContactsTab
            contacts={contacts}
            createContactMut={mutations.createContactMut}
            updateContactMut={mutations.updateContactMut}
            deleteContactMut={mutations.deleteContactMut}
            firstName={firstName}
            setFirstName={setFirstName}
            lastName={lastName}
            setLastName={setLastName}
            email={email}
            setEmail={setEmail}
            phone={phone}
            setPhone={setPhone}
            title={title}
            setTitle={setTitle}
            isPrimary={isPrimary}
            setIsPrimary={setIsPrimary}
          />
        )}
      </ErrorBoundary>
    </div>
  );
}
