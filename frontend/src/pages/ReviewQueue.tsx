import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  approveAnalysis,
  approveDocument,
  approveFollowUp,
  approveQuestionnaire,
  approveResearch,
  completeReviewTask,
  getReviewQueue,
  type ReviewQueueItem,
} from '../api/orchestrator';
import { TASK_TYPE_LABELS } from '../types/assigned-task';

function entityHref(item: ReviewQueueItem) {
  if (item.entity.kind === 'lead') {
    return `/leads/${item.entity.id}`;
  }
  const tab = item.artifact?.tab;
  return tab
    ? `/clients/${item.entity.id}?tab=${tab}`
    : `/clients/${item.entity.id}`;
}

function ReviewCard({ item }: { item: ReviewQueueItem }) {
  const queryClient = useQueryClient();

  const approveMut = useMutation({
    mutationFn: async () => {
      if (item.artifact?.kind === 'research' && item.entity.kind === 'lead') {
        await approveResearch(item.entity.id);
      } else if (item.artifact?.kind === 'analysis') {
        await approveAnalysis(item.artifact.id);
      } else if (item.artifact?.kind === 'questionnaire') {
        if (item.task.type === 'REVIEW_FOLLOW_UP') {
          await approveFollowUp(item.entity.id, item.artifact.id);
        } else {
          await approveQuestionnaire(item.artifact.id);
        }
      } else if (item.artifact?.kind === 'document') {
        await approveDocument(item.artifact.id);
      } else if (item.task.type === 'REVIEW_FOLLOW_UP' && item.entity.kind === 'lead') {
        await approveFollowUp(item.entity.id);
      }
      await completeReviewTask(item.task.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['review-queue'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const taskLabel =
    TASK_TYPE_LABELS[item.task.type as keyof typeof TASK_TYPE_LABELS] ??
    item.task.title;

  return (
    <article className="rounded-xl border border-mm-border bg-mm-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-mm-muted">
            {item.entity.kind === 'lead' ? 'Lead' : 'Client'}
          </p>
          <h2 className="text-lg font-semibold text-mm-text">
            <Link to={entityHref(item)} className="hover:underline">
              {item.entity.name}
            </Link>
          </h2>
          <p className="mt-1 text-sm text-mm-muted">{taskLabel}</p>
          {item.task.description && (
            <p className="mt-1 text-sm text-mm-muted">{item.task.description}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={entityHref(item)}
            className="rounded-lg border border-mm-border px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg"
          >
            Open workspace
          </Link>
          {(item.artifact || item.task.type === 'REVIEW_FOLLOW_UP') && (
            <button
              type="button"
              onClick={() => approveMut.mutate()}
              disabled={approveMut.isPending}
              className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {approveMut.isPending ? 'Approving…' : 'Approve & continue'}
            </button>
          )}
        </div>
      </div>

      {item.artifact?.content && (
        <div className="mt-4 max-h-64 overflow-y-auto rounded-lg border border-mm-border bg-mm-bg p-4">
          <p className="mb-2 text-xs font-medium text-mm-muted">
            {item.artifact.title} · {item.artifact.reviewStatus.replace(/_/g, ' ')}
          </p>
          <pre className="whitespace-pre-wrap text-sm text-mm-text font-sans">
            {item.artifact.content.slice(0, 4000)}
            {item.artifact.content.length > 4000 ? '\n\n[… truncated preview]' : ''}
          </pre>
        </div>
      )}

      {!item.artifact && (
        <p className="mt-4 text-sm text-amber-800">
          No draft linked — open the workspace to complete this step manually.
        </p>
      )}

      {approveMut.isError && (
        <p className="mt-3 text-sm text-red-600">Failed to approve. Try again.</p>
      )}
    </article>
  );
}

export default function ReviewQueuePage() {
  const { data: items = [], isLoading, error } = useQuery({
    queryKey: ['review-queue'],
    queryFn: getReviewQueue,
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">Review queue</h1>
        <p className="mt-1 text-sm text-mm-muted">
          AI drafts waiting for your review. Approve to continue the automated
          workflow — calls and sends stay with you.
        </p>
      </div>

      {isLoading && <p className="text-mm-muted">Loading review queue…</p>}
      {error && (
        <p className="text-red-600">Failed to load review queue.</p>
      )}

      {!isLoading && items.length === 0 && (
        <div className="rounded-xl border border-mm-border bg-mm-surface p-8 text-center">
          <p className="text-mm-text font-medium">All caught up</p>
          <p className="mt-1 text-sm text-mm-muted">
            New items appear here when agents finish drafts.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {items.map((item) => (
          <ReviewCard key={item.task.id} item={item} />
        ))}
      </div>
    </div>
  );
}
