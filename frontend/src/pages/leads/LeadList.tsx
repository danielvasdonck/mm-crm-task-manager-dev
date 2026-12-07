import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { createLead, getLeadDuplicates, getLeads } from '../../api/leads';
import { getGmailAuthUrl, getGmailStatus, syncGmail } from '../../api/gmail';
import { DuplicateLeadBanner } from '../../components/DuplicateLeadBanner';
import { GmailSyncFeedback } from '../../components/GmailSyncFeedback';
import { ResearchRiskBadge } from '../../components/ResearchRiskBanner';
import { EmptyState } from '../../components/ui/EmptyState';
import { RelativeTime } from '../../components/ui/RelativeTime';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { TabBar } from '../../components/ui/TabBar';
import { TableSkeleton } from '../../components/ui/TableSkeleton';
import {
  formatLeadPipelineLabel,
  formatLeadSource,
  leadWorkers,
  type LeadTab,
} from '../../types/lead';
import { isIntakeComplete } from '../../utils/lead-intake-status';
import { countLeadsByTab, filterLeadsByTab } from '../../utils/lead-list-filters';
import { useAuth } from '../../contexts/AuthContext';

const TABS: { id: LeadTab; label: string }[] = [
  { id: 'needs_review', label: 'Needs review' },
  { id: 'research', label: 'In progress' },
  { id: 'ready', label: 'Ready to promote' },
  { id: 'disqualified', label: 'Archived' },
  { id: 'all', label: 'All' },
];

function resetManualForm(setters: {
  setCompanyName: (v: string) => void;
  setContactName: (v: string) => void;
  setEmail: (v: string) => void;
  setPhone: (v: string) => void;
  setWebsite: (v: string) => void;
  setSummary: (v: string) => void;
}) {
  setters.setCompanyName('');
  setters.setContactName('');
  setters.setEmail('');
  setters.setPhone('');
  setters.setWebsite('');
  setters.setSummary('');
}

export default function LeadsList() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<LeadTab>('needs_review');
  const [search, setSearch] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [summary, setSummary] = useState('');

  const { data: leads = [], isLoading, error } = useQuery({
    queryKey: ['leads', { search }],
    queryFn: () =>
      getLeads({
        search: search || undefined,
      }),
  });

  const tabCounts = useMemo(() => countLeadsByTab(leads), [leads]);
  const filteredLeads = useMemo(() => filterLeadsByTab(leads, tab), [leads, tab]);

  const tabsWithCounts = TABS.map((t) => ({
    ...t,
    count: tabCounts[t.id],
  }));

  const { data: gmailStatus } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: getGmailStatus,
    enabled: can('gmail:manage'),
  });

  const emailForDuplicateCheck = email.trim();
  const { data: emailDuplicates = [] } = useQuery({
    queryKey: ['lead-duplicates', emailForDuplicateCheck],
    queryFn: () => getLeadDuplicates(emailForDuplicateCheck),
    enabled: emailForDuplicateCheck.includes('@') && emailForDuplicateCheck.length > 3,
  });

  const createMutation = useMutation({
    mutationFn: createLead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      resetManualForm({
        setCompanyName,
        setContactName,
        setEmail,
        setPhone,
        setWebsite,
        setSummary,
      });
      setShowManual(false);
    },
  });

  const syncMutation = useMutation({
    mutationFn: syncGmail,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['gmail-status'] });
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      companyName,
      contactName,
      email,
      source: 'manual',
      phone: phone.trim() || undefined,
      website: website.trim() || undefined,
      summary: summary.trim() || undefined,
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-mm-text">Leads</h1>
          <p className="mt-1 text-mm-muted">Loading pipeline…</p>
        </div>
        <TableSkeleton rows={6} cols={7} />
      </div>
    );
  }

  if (error) return <p className="text-red-600">Failed to load leads.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">Leads</h1>
        <p className="mt-1 text-mm-muted">
          Gmail intake → accept (Contact) → research → promote (Client)
        </p>
      </div>

      {can('gmail:manage') && (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-mm-border bg-mm-surface p-4">
        {gmailStatus?.connected ? (
          <>
            <span className="text-sm text-mm-muted">
              Gmail: {gmailStatus.email ?? 'Connected'} · Last sync:{' '}
              {gmailStatus.lastSyncedAt ? (
                <RelativeTime date={gmailStatus.lastSyncedAt} staleDays={0} />
              ) : (
                'Never'
              )}
            </span>
            <button
              type="button"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {syncMutation.isPending ? 'Syncing…' : 'Sync Gmail'}
            </button>
            <a
              href={getGmailAuthUrl()}
              className="rounded-lg border border-mm-border bg-white px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg"
            >
              Enable Drive previews
            </a>
          </>
        ) : (
          <a
            href={getGmailAuthUrl()}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Connect Gmail
          </a>
        )}
        {syncMutation.isSuccess && syncMutation.data && (
          <GmailSyncFeedback result={syncMutation.data} />
        )}
        {syncMutation.isError && (
          <span className="text-sm text-red-600">Gmail sync failed.</span>
        )}
      </div>
      )}

      <div className="sticky top-0 z-30 -mx-6 border-b border-mm-border bg-mm-bg/95 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-mm-bg/80 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
        <div className="flex flex-wrap items-center gap-3">
          <TabBar<LeadTab> tabs={tabsWithCounts} active={tab} onChange={setTab} />
          <input
            type="search"
            placeholder="Search company, contact, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ml-auto min-w-0 flex-1 rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-sm sm:max-w-xs md:max-w-sm"
          />
        </div>
      </div>

      <details
        open={showManual}
        onToggle={(e) => setShowManual((e.target as HTMLDetailsElement).open)}
        className="rounded-xl border border-mm-border bg-mm-surface p-4"
      >
        <summary className="cursor-pointer text-sm font-medium text-neutral-700">
          Add lead manually
        </summary>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-sm text-mm-muted">
            Paste email content, LinkedIn notes, or call context into intake notes — research AI
            uses this the same way as Gmail/cal.com emails.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <input
              required
              placeholder="Company *"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Contact *"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
            <input
              type="tel"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm"
            />
            <input
              type="url"
              placeholder="Website (https://…)"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm md:col-span-2"
            />
          </div>
          {emailDuplicates.length > 0 && (
            <DuplicateLeadBanner duplicates={emailDuplicates} />
          )}
          <textarea
            rows={8}
            placeholder="Intake notes — paste email, form answers, how they found you, what they want…"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-lg border border-mm-border p-3 text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Adding…' : 'Add lead'}
            </button>
            {createMutation.isError && (
              <span className="text-sm text-red-600">Failed to add lead. Check website URL format.</span>
            )}
          </div>
        </form>
      </details>

      <div className="overflow-hidden rounded-xl border border-mm-border bg-mm-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-mm-border bg-mm-bg">
            <tr>
              <th className="px-4 py-3 font-medium text-neutral-700">Company</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Contact</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Status</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Source</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Working</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Updated</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Client</th>
            </tr>
          </thead>
          <tbody>
            {filteredLeads.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    title="No leads in this view"
                    description={
                      search
                        ? 'Try a different search or switch tabs.'
                        : 'Sync Gmail to pull new leads, or add one manually.'
                    }
                    action={
                      !search && (
                        <div className="flex flex-wrap justify-center gap-2">
                          {gmailStatus?.connected ? (
                            <button
                              type="button"
                              onClick={() => syncMutation.mutate()}
                              disabled={syncMutation.isPending}
                              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                            >
                              Sync Gmail
                            </button>
                          ) : (
                            <a
                              href={getGmailAuthUrl()}
                              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
                            >
                              Connect Gmail
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowManual(true)}
                            className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg"
                          >
                            Add manually
                          </button>
                        </div>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredLeads.map((lead) => (
                <tr key={lead.id} className="border-b border-mm-border hover:bg-mm-bg">
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/leads/${lead.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {lead.companyName}
                      </Link>
                      {lead.researchBrief && (
                        <ResearchRiskBadge brief={lead.researchBrief} />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">{lead.contactName}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge>{formatLeadPipelineLabel(lead)}</StatusBadge>
                      {lead.pipelineStage === 'LEAD' && !isIntakeComplete(lead) && (
                        <StatusBadge variant="amber">Needs details</StatusBadge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-mm-muted">{formatLeadSource(lead.source)}</td>
                  <td className="px-4 py-3 text-sm text-mm-muted">{leadWorkers(lead)}</td>
                  <td className="px-4 py-3 text-xs">
                    <RelativeTime date={lead.updatedAt} />
                  </td>
                  <td className="px-4 py-3">
                    {lead.pipelineStage === 'CLIENT' && lead.clientId ? (
                      <Link
                        to={`/clients/${lead.clientId}`}
                        className="text-blue-700 hover:underline"
                      >
                        View →
                      </Link>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
