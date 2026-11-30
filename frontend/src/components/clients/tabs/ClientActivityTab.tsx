import { Link } from 'react-router-dom';
import { ActivityTimeline } from '../../ActivityTimeline';
import type { LeadActivity } from '../../../types/lead';
import type { SourceLeadSummary } from '../../../types/client';
import { formatLeadPipelineLabel, formatLeadSource } from '../../../types/lead';

type Props = {
  activities: LeadActivity[];
  sourceLead?: SourceLeadSummary | null;
};

export function ClientActivityTab({ activities, sourceLead }: Props) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="text-lg font-semibold text-mm-text">Account activity</h2>
        <p className="mt-1 text-sm text-mm-muted">
          Everything that happened on this account — lead history, AI runs, document
          changes, uploads, and engagement updates.
        </p>
        {sourceLead && (
          <p className="mt-3 text-sm text-mm-muted">
            Promoted from{' '}
            <Link
              to={`/leads/${sourceLead.id}`}
              className="font-medium text-blue-700 hover:underline"
            >
              {sourceLead.contactName} ({sourceLead.companyName})
            </Link>
            {' · '}
            {formatLeadSource(sourceLead.source)} · {formatLeadPipelineLabel(sourceLead)}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-mm-text">
            {activities.length} event{activities.length === 1 ? '' : 's'}
          </h3>
          {sourceLead && (
            <Link
              to={`/leads/${sourceLead.id}`}
              className="text-sm font-medium text-blue-700 hover:underline"
            >
              View lead timeline →
            </Link>
          )}
        </div>
        <ActivityTimeline activities={activities} />
      </section>
    </div>
  );
}
