import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getTeamWorkload } from '../api/assigned-tasks';
import { getClients } from '../api/clients';
import { getLeads } from '../api/leads';
import { getGmailAuthUrl, getGmailStatus, syncGmail } from '../api/gmail';
import { getPlaybookQueue } from '../api/playbook';
import { getReviewQueue } from '../api/orchestrator';
import { getMorningBrief } from '../api/intelligence';
import { GmailSyncFeedback } from '../components/GmailSyncFeedback';
import { AiUsagePanel } from '../components/AiUsagePanel';
import { RelativeTime } from '../components/ui/RelativeTime';
import { CLIENT_ENGAGEMENT_LABELS } from '../types/client';
import {
  relevantFolderKeys,
  workspaceProgressLabel,
} from '../utils/client-workspace-status';
import { countLeadsByTab } from '../utils/lead-list-filters';
import { isStale } from '../utils/format-relative-time';
import { useAuth } from '../contexts/AuthContext';

const STAT_CARDS = [
  {
    key: 'needs_review' as const,
    label: 'Needs review',
    hint: 'New leads awaiting intake',
    to: '/leads',
    border: 'border-amber-200',
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    count: 'text-amber-950',
  },
  {
    key: 'research' as const,
    label: 'In progress',
    hint: 'Contact stage — research & discovery',
    to: '/leads',
    border: 'border-blue-200',
    bg: 'bg-blue-50',
    text: 'text-blue-900',
    count: 'text-blue-950',
  },
  {
    key: 'ready' as const,
    label: 'Ready to promote',
    hint: 'Research approved — create client',
    to: '/leads',
    border: 'border-green-200',
    bg: 'bg-green-50',
    text: 'text-green-900',
    count: 'text-green-950',
  },
];

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const { data: leads = [] } = useQuery({
    queryKey: ['leads', { dashboard: true }],
    queryFn: () => getLeads(),
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
  });

  const { data: gmailStatus } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: getGmailStatus,
    enabled: can('gmail:manage'),
  });

  const { data: playbookQueue = [] } = useQuery({
    queryKey: ['playbook-queue'],
    queryFn: () => getPlaybookQueue(8),
  });

  const { data: workload = [] } = useQuery({
    queryKey: ['tasks-workload'],
    queryFn: getTeamWorkload,
    enabled: can('tasks:read_team'),
  });

  const { data: reviewQueue = [] } = useQuery({
    queryKey: ['review-queue'],
    queryFn: getReviewQueue,
    enabled: can('tasks:read'),
  });

  const { data: morningBrief } = useQuery({
    queryKey: ['morning-brief'],
    queryFn: getMorningBrief,
    enabled: can('clients:read'),
  });

  const syncMutation = useMutation({
    mutationFn: syncGmail,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['gmail-status'] });
    },
  });

  const tabCounts = countLeadsByTab(leads);

  const activeClients = clients.filter(
    (c) => c.engagementStage === 'PROPOSAL' || c.engagementStage === 'WON',
  );

  const needsAttention = activeClients
    .map((client) => {
      const workspace = client.workspace;
      if (!workspace) return null;
      const keys = relevantFolderKeys(client.engagementStage);
      const next = workspace.folders.find(
        (f) => keys.includes(f.key) && !f.complete,
      );
      if (!next) return null;
      return {
        client,
        next,
        progress: workspaceProgressLabel(workspace, client.engagementStage),
      };
    })
    .filter(Boolean)
    .slice(0, 5);

  const goingCold = [
    ...leads
      .filter(
        (l) =>
          l.pipelineStage !== 'ARCHIVED' &&
          l.status !== 'DISQUALIFIED' &&
          isStale(l.updatedAt, 7),
      )
      .map((l) => ({
        kind: 'lead' as const,
        id: l.id,
        title: l.companyName,
        date: l.updatedAt,
        href: `/leads/${l.id}`,
      })),
    ...clients
      .filter(
        (c) =>
          (c.engagementStage === 'PROPOSAL' || c.engagementStage === 'WON') &&
          isStale(c.lastActivityAt ?? c.updatedAt, 7),
      )
      .map((c) => ({
        kind: 'client' as const,
        id: c.id,
        title: c.name,
        date: c.lastActivityAt ?? c.updatedAt,
        href: `/clients/${c.id}`,
      })),
  ]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">Dashboard</h1>
        <p className="mt-1 text-mm-muted">What needs your attention today</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {STAT_CARDS.map((card) => (
          <Link
            key={card.key}
            to={card.to}
            className={`rounded-xl border p-6 transition-shadow hover:shadow-sm ${card.border} ${card.bg}`}
          >
            <p className={`text-3xl font-semibold tabular-nums ${card.count}`}>
              {tabCounts[card.key]}
            </p>
            <p className={`mt-1 text-sm font-medium ${card.text}`}>{card.label}</p>
            <p className="mt-0.5 text-xs text-mm-muted">{card.hint}</p>
          </Link>
        ))}
      </div>

      {can('clients:read') &&
        morningBrief &&
        morningBrief.requiringAttention > 0 && (
          <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-emerald-950">
                  Morning Intelligence ({morningBrief.requiringAttention})
                </h2>
                <p className="mt-1 text-sm text-emerald-900/80">
                  {morningBrief.totalEventsYesterday} events detected —{' '}
                  {morningBrief.requiringAttention} need your attention.
                </p>
              </div>
              <Link
                to="/intelligence"
                className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Open briefing →
              </Link>
            </div>
          </section>
        )}

      {can('tasks:read') && reviewQueue.length > 0 && (
        <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-blue-950">
                Review queue ({reviewQueue.length})
              </h2>
              <p className="mt-1 text-sm text-blue-900/80">
                AI drafts ready for your approval before the workflow continues.
              </p>
            </div>
            <Link
              to="/review"
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Open review queue →
            </Link>
          </div>
        </section>
      )}

      {can('tasks:read_team') && workload.length > 0 && (
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-lg font-semibold text-mm-text">Team workload</h2>
          <p className="mt-1 text-sm text-mm-muted">Who is working on which leads.</p>
          <ul className="mt-4 divide-y divide-mm-border rounded-lg border border-mm-border">
            {workload.map((lead) => {
              const people = [
                ...lead.members.map((m) => m.user.name),
                ...lead.assignedTasks.map((t) => t.assignee.name),
              ];
              const unique = [...new Set(people)];
              return (
                <li
                  key={lead.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <Link
                      to={`/leads/${lead.id}`}
                      className="font-medium text-mm-text hover:underline"
                    >
                      {lead.companyName}
                    </Link>
                    <p className="text-xs text-mm-muted">
                      {unique.length > 0 ? `Working: ${unique.join(', ')}` : 'No assignees'}
                      {lead.assignedTasks.length > 0 &&
                        ` · ${lead.assignedTasks.length} open task(s)`}
                    </p>
                  </div>
                  <Link
                    to={`/leads/${lead.id}`}
                    className="text-sm font-medium text-blue-700 hover:underline"
                  >
                    Open lead →
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {goingCold.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-6">
          <h2 className="text-lg font-semibold text-amber-950">Going cold</h2>
          <p className="mt-1 text-sm text-amber-900/80">
            No activity in 7+ days — worth a follow-up.
          </p>
          <ul className="mt-4 divide-y divide-amber-200/80 rounded-lg border border-amber-200 bg-white/60">
            {goingCold.map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <Link
                    to={item.href}
                    className="font-medium text-mm-text hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-mm-muted">
                    {item.kind === 'lead' ? 'Lead' : 'Client'} · last updated{' '}
                    <RelativeTime date={item.date} staleDays={0} />
                  </p>
                </div>
                <Link
                  to={item.href}
                  className="text-sm font-medium text-amber-900 hover:underline"
                >
                  Follow up →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {can('ai_usage:read') && <AiUsagePanel />}

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="text-lg font-semibold text-mm-text">Your queue</h2>
        <p className="mt-1 text-sm text-mm-muted">
          Next best action per lead and client.
        </p>
        {playbookQueue.length === 0 ? (
          <p className="mt-4 text-sm text-mm-muted">Nothing needs action right now.</p>
        ) : (
          <ul className="mt-4 divide-y divide-mm-border rounded-lg border border-mm-border">
            {playbookQueue.map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={
                      item.kind === 'lead'
                        ? `/leads/${item.id}`
                        : `/clients/${item.id}`
                    }
                    className="font-medium text-mm-text hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-mm-muted">
                    {item.kind === 'lead' ? 'Lead' : 'Client'} ·{' '}
                    {item.playbook.nextStep?.label ?? '—'} ·{' '}
                    {item.playbook.progressLabel}
                  </p>
                  {item.playbook.nextStep?.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-neutral-600">
                      {item.playbook.nextStep.description}
                    </p>
                  )}
                </div>
                <Link
                  to={
                    item.kind === 'lead'
                      ? `/leads/${item.id}`
                      : `/clients/${item.id}?tab=${item.playbook.nextStep?.tab ?? 'overview'}`
                  }
                  className="shrink-0 rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
                >
                  {item.playbook.nextStep?.label ?? 'Open'} →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-mm-text">Directory</h2>
          <Link to="/clients" className="text-sm font-medium text-blue-700 hover:underline">
            Open full directory →
          </Link>
        </div>
        <p className="mt-1 text-sm text-mm-muted">
          Clients with incomplete workspace folders.
        </p>
        {needsAttention.length === 0 ? (
          <p className="mt-4 text-sm text-mm-muted">
            All active clients have their current-stage folders complete.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-mm-border rounded-lg border border-mm-border">
            {needsAttention.map((item) => (
              <li
                key={item!.client.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <Link
                    to={`/clients/${item!.client.id}`}
                    className="font-medium text-mm-text hover:underline"
                  >
                    {item!.client.name}
                  </Link>
                  <p className="text-xs text-mm-muted">
                    {CLIENT_ENGAGEMENT_LABELS[item!.client.engagementStage]} ·{' '}
                    {item!.progress} folders
                    {item!.client.lastActivityAt && (
                      <>
                        {' · '}
                        <RelativeTime date={item!.client.lastActivityAt} />
                      </>
                    )}
                  </p>
                </div>
                <Link
                  to={`/clients/${item!.client.id}?tab=${item!.next.tab}`}
                  className="text-sm font-medium text-blue-700 hover:underline"
                >
                  Continue {item!.next.label} →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {can('gmail:manage') && (
      <div className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="text-lg font-semibold text-mm-text">Gmail intake</h2>
        <p className="mt-1 text-sm text-mm-muted">
          {gmailStatus?.connected
            ? `Connected as ${gmailStatus.email ?? 'Gmail'}`
            : 'Connect Gmail to sync labeled leads'}
        </p>
        {gmailStatus?.connected && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {syncMutation.isPending ? 'Syncing…' : 'Sync now'}
            </button>
            <a
              href={getGmailAuthUrl()}
              className="rounded-lg border border-mm-border bg-white px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg"
            >
              Enable Drive previews
            </a>
          </div>
        )}
        {syncMutation.isSuccess && syncMutation.data && (
          <GmailSyncFeedback result={syncMutation.data} className="mt-3" />
        )}
      </div>
      )}
    </div>
  );
}
