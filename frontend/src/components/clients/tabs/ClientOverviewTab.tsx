import type { UseMutationResult } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { WorkspaceChecklist } from '../WorkspaceChecklist';
import { ActivityTimeline } from '../../ActivityTimeline';
import { ResearchRiskBanner } from '../../ResearchRiskBanner';
import { DocumentDownloadButtons } from '../../documents/DocumentDownloadButtons';
import type { ClientEngagementStage, ClientWithContacts } from '../../../types/client';
import type { Deal } from '../../../types/deal';
import type { ClientDocument } from '../../../types/document';
import type { LeadActivity } from '../../../types/lead';
import type { ClientWorkspaceStatus } from '../../../types/workspace';
import { DEAL_STAGE_LABELS } from '../../../types/deal';
import { formatDealCurrency } from '../../../utils/deal-format';
import { formatLeadPipelineLabel, formatLeadSource } from '../../../types/lead';
import { relevantFolderKeys } from '../../../utils/client-workspace-status';
import type { Tab } from '../client-detail.types';

type Props = {
  clientId: string;
  client: ClientWithContacts;
  workspace: ClientWorkspaceStatus;
  deals: Deal[];
  activities: LeadActivity[];
  workspaceProgress: string;
  isProposalStage: boolean;
  engagementMut: UseMutationResult<unknown, Error, ClientEngagementStage, unknown>;
  selectTab: (tab: Tab) => void;
  analysisDoc?: ClientDocument;
  followUpDoc?: ClientDocument;
  scopingDoc?: ClientDocument;
  proposalDoc?: ClientDocument;
  hasWork: boolean;
  workDraftCount: number;
  workFinalCount: number;
};

export function ClientOverviewTab({
  clientId,
  client,
  workspace,
  deals,
  activities,
  workspaceProgress,
  isProposalStage,
  engagementMut,
  selectTab,
  analysisDoc,
  followUpDoc,
  scopingDoc,
  proposalDoc,
  hasWork,
  workDraftCount,
  workFinalCount,
}: Props) {
  const sourceLead = client.sourceLead;

  return (
    <div className="space-y-6">
      {sourceLead?.researchBrief && (
        <ResearchRiskBanner brief={sourceLead.researchBrief} />
      )}

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-mm-text">Workspace</h2>
          <span className="text-sm text-mm-muted">{workspaceProgress} folders complete</span>
        </div>
        <WorkspaceChecklist
          clientId={clientId}
          workspace={workspace}
          folderKeys={relevantFolderKeys(client.engagementStage)}
        />
      </section>

      {isProposalStage && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-semibold text-mm-text">Engagement outcome</p>
          <p className="mt-1 text-sm text-mm-muted">
            Mark when the proposal phase is resolved. Deal stage syncs automatically.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={engagementMut.isPending}
              onClick={() => engagementMut.mutate('WON')}
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-50"
            >
              Mark won
            </button>
            <button
              type="button"
              disabled={engagementMut.isPending}
              onClick={() => engagementMut.mutate('LOST')}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              Mark lost
            </button>
            <button
              type="button"
              disabled={engagementMut.isPending}
              onClick={() => engagementMut.mutate('CLOSED')}
              className="rounded-lg border border-mm-border bg-mm-surface px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
            >
              Mark closed
            </button>
          </div>
        </section>
      )}

      {sourceLead && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
          <p className="text-sm font-semibold text-mm-text">Lead pipeline</p>
          <p className="mt-1 text-sm text-neutral-700">
            {sourceLead.contactName} · {sourceLead.email}
          </p>
          <p className="mt-1 text-sm text-mm-muted">
            {formatLeadPipelineLabel(sourceLead)}
            {sourceLead.source ? ` · ${formatLeadSource(sourceLead.source)}` : ''}
          </p>
          <Link
            to={`/leads/${sourceLead.id}`}
            className="mt-3 inline-block text-sm font-medium text-blue-700 hover:underline"
          >
            Open lead →
          </Link>
        </div>
      )}

      {analysisDoc && (
        <div className="rounded-xl border border-green-100 bg-green-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-mm-text">Situational analysis saved</p>
              <p className="mt-1 text-sm text-mm-muted">{analysisDoc.title}</p>
            </div>
            <DocumentDownloadButtons
              documentId={analysisDoc.id}
              title={analysisDoc.title}
              label="Download analysis"
              disabled={!analysisDoc.contentMarkdown?.trim()}
            />
          </div>
          <button
            type="button"
            onClick={() => selectTab('analysis')}
            className="mt-3 text-sm font-medium text-blue-700 hover:underline"
          >
            View in Analysis →
          </button>
        </div>
      )}

      {followUpDoc && (
        <div className="rounded-xl border border-green-100 bg-green-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-mm-text">Follow-up questions saved</p>
              <p className="mt-1 text-sm text-mm-muted">{followUpDoc.title}</p>
            </div>
            <DocumentDownloadButtons
              documentId={followUpDoc.id}
              title={followUpDoc.title}
              label="Download follow-up"
              disabled={!followUpDoc.contentMarkdown?.trim()}
            />
          </div>
          <button
            type="button"
            onClick={() => selectTab('strategy')}
            className="mt-3 text-sm font-medium text-blue-700 hover:underline"
          >
            View in Strategy →
          </button>
        </div>
      )}

      {scopingDoc && (
        <div className="rounded-xl border border-green-100 bg-green-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-mm-text">Scoping brief saved</p>
              <p className="mt-1 text-sm text-mm-muted">{scopingDoc.title}</p>
            </div>
            <DocumentDownloadButtons
              documentId={scopingDoc.id}
              title={scopingDoc.title}
              label="Download scoping"
              disabled={!scopingDoc.contentMarkdown?.trim()}
            />
          </div>
          <button
            type="button"
            onClick={() => selectTab('strategy')}
            className="mt-3 text-sm font-medium text-blue-700 hover:underline"
          >
            View in Strategy →
          </button>
        </div>
      )}

      {proposalDoc && (
        <div className="rounded-xl border border-green-100 bg-green-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-mm-text">Proposal draft saved</p>
              <p className="mt-1 text-sm text-mm-muted">{proposalDoc.title}</p>
            </div>
            <DocumentDownloadButtons
              documentId={proposalDoc.id}
              title={proposalDoc.title}
              label="Download proposal"
              disabled={!proposalDoc.contentMarkdown?.trim()}
            />
          </div>
          <button
            type="button"
            onClick={() => selectTab('proposal')}
            className="mt-3 text-sm font-medium text-blue-700 hover:underline"
          >
            View in Proposal →
          </button>
        </div>
      )}

      {hasWork && (
        <div className="rounded-xl border border-green-100 bg-green-50 p-4">
          <p className="text-sm font-semibold text-mm-text">Work in progress</p>
          <p className="mt-1 text-sm text-mm-muted">
            {workDraftCount} draft · {workFinalCount} final
          </p>
          <button
            type="button"
            onClick={() => selectTab('work')}
            className="mt-3 text-sm font-medium text-blue-700 hover:underline"
          >
            View in Work →
          </button>
        </div>
      )}

      {(sourceLead || activities.length > 0) && (
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-mm-text">Recent activity</h2>
            <button
              type="button"
              onClick={() => selectTab('activity')}
              className="text-sm font-medium text-blue-700 hover:underline"
            >
              View all activity →
            </button>
          </div>
          <ActivityTimeline activities={activities} compact limit={5} />
        </section>
      )}

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-mm-text">Deals</h2>
          <Link
            to="/deals"
            className="text-sm font-medium text-blue-700 hover:underline"
          >
            Open pipeline →
          </Link>
        </div>
        <p className="mb-4 text-sm text-mm-muted">
          Deal stage and engagement stage stay in sync — moving a deal to Won or Lost on the
          pipeline updates this client&apos;s engagement stage.
        </p>
        {deals.length === 0 ? (
          <p className="text-sm text-mm-muted">No deals yet.</p>
        ) : (
          <ul className="divide-y divide-mm-border rounded-lg border border-mm-border">
            {deals.map((deal) => (
              <li
                key={deal.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-mm-text">{deal.title}</p>
                  <p className="text-xs text-mm-muted">
                    {formatDealCurrency(deal.value)}
                    {deal.expectedCloseDate &&
                      ` · Close ${new Date(deal.expectedCloseDate).toLocaleDateString()}`}
                  </p>
                </div>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium">
                  {DEAL_STAGE_LABELS[deal.stage]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
