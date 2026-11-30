import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createClient, deleteClient, getClients } from '../../api/clients';
import { WorkspaceChecklist } from '../../components/clients/WorkspaceChecklist';
import { EmptyState } from '../../components/ui/EmptyState';
import { RelativeTime } from '../../components/ui/RelativeTime';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { TableSkeleton } from '../../components/ui/TableSkeleton';
import { formatLeadPipelineLabel } from '../../types/lead';
import { CLIENT_ENGAGEMENT_LABELS } from '../../types/client';
import {
  computeClientWorkspaceStatus,
  relevantFolderKeys,
  workspaceProgressLabel,
} from '../../utils/client-workspace-status';

function engagementVariant(
  stage: keyof typeof CLIENT_ENGAGEMENT_LABELS,
): 'neutral' | 'green' | 'red' | 'blue' | 'amber' {
  if (stage === 'WON') return 'green';
  if (stage === 'LOST') return 'red';
  if (stage === 'PROPOSAL') return 'blue';
  return 'neutral';
}

export default function ClientsList() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [search, setSearch] = useState('');

  const { data: clients = [], isLoading, error } = useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
  });

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.industry?.toLowerCase().includes(q) ?? false) ||
      (c.sourceLead?.contactName.toLowerCase().includes(q) ?? false)
    );
  });

  const createMutation = useMutation({
    mutationFn: createClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setName('');
      setIndustry('');
      setWebsite('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      name,
      industry: industry || undefined,
      website: website || undefined,
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-mm-text">Directory</h1>
          <p className="mt-1 text-mm-muted">Loading clients…</p>
        </div>
        <TableSkeleton rows={6} cols={7} />
      </div>
    );
  }

  if (error) return <p className="text-red-600">Failed to load directory.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">Directory</h1>
        <p className="mt-1 text-mm-muted">
          Mind-melt workspace index — folder completion per client (00 Source → 07 Admin).
        </p>
      </div>

      <details className="rounded-xl border border-mm-border bg-mm-surface p-4">
        <summary className="cursor-pointer text-sm font-medium text-neutral-700">
          Add client manually (legacy)
        </summary>
        <p className="mt-2 text-sm text-mm-muted">
          Prefer promoting leads from the Leads page so pipeline and client stay linked.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-4">
          <input
            type="text"
            placeholder="Client name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Industry"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <input
            type="url"
            placeholder="https://website.com"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Adding…' : 'Add client'}
          </button>
        </form>
      </details>

      <div className="sticky top-0 z-30 -mx-6 border-b border-mm-border bg-mm-bg/95 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-mm-bg/80 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-mm-muted">
            {filtered.length} client{filtered.length === 1 ? '' : 's'}
            {search ? ` matching “${search.trim()}”` : ''}
          </p>
          <input
            type="search"
            placeholder="Filter clients…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ml-auto min-w-0 flex-1 rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-sm sm:max-w-xs md:max-w-sm"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-mm-border bg-mm-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-mm-border bg-mm-bg">
            <tr>
              <th className="px-4 py-3 font-medium text-neutral-700">Client</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Stage</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Progress</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Last activity</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Workspace</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Next</th>
              <th className="px-4 py-3 font-medium text-neutral-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    title="No clients yet"
                    description="Promote a lead when proposal work begins."
                    action={
                      <Link
                        to="/leads"
                        className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
                      >
                        Go to Leads →
                      </Link>
                    }
                  />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    title="No matches"
                    description="Try a different search term."
                  />
                </td>
              </tr>
            ) : (
              filtered.map((client) => {
                const workspace =
                  client.workspace ??
                  computeClientWorkspaceStatus([]);
                const progress = workspaceProgressLabel(
                  workspace,
                  client.engagementStage,
                );
                const folderKeys = relevantFolderKeys(client.engagementStage);
                const next = workspace.folders.find(
                  (f) => folderKeys.includes(f.key) && !f.complete,
                );

                return (
                  <tr
                    key={client.id}
                    className="border-b border-mm-border align-top hover:bg-mm-bg"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/clients/${client.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {client.name}
                      </Link>
                      {client.sourceLead && (
                        <p className="mt-1 text-xs text-mm-muted">
                          <Link
                            to={`/leads/${client.sourceLead.id}`}
                            className="text-blue-700 hover:underline"
                          >
                            Lead: {client.sourceLead.contactName}
                          </Link>
                          {' · '}
                          {formatLeadPipelineLabel(client.sourceLead)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge variant={engagementVariant(client.engagementStage)}>
                        {CLIENT_ENGAGEMENT_LABELS[client.engagementStage]}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 font-medium text-mm-text">{progress}</td>
                    <td className="px-4 py-3 text-xs">
                      <RelativeTime date={client.lastActivityAt} />
                    </td>
                    <td className="px-4 py-3">
                      <WorkspaceChecklist
                        clientId={client.id}
                        workspace={workspace}
                        folderKeys={folderKeys}
                        compact
                      />
                    </td>
                    <td className="px-4 py-3">
                      {next ? (
                        <Link
                          to={`/clients/${client.id}?tab=${next.tab}`}
                          className="text-sm font-medium text-blue-700 hover:underline"
                        >
                          {next.label} →
                        </Link>
                      ) : (
                        <span className="text-sm text-green-700">Complete ✓</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(client.id)}
                        disabled={deleteMutation.isPending}
                        className="text-sm text-red-600 hover:text-red-700"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
