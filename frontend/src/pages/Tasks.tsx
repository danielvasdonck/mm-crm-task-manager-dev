import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRound, UsersRound } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { TaskListsBoard } from '../components/tasks/TaskListsBoard';
import {
  cancelTask,
  getMyTasks,
  getTeamTasks,
  updateTask,
} from '../api/assigned-tasks';
import { getTaskBoard } from '../api/task-board';
import { useAuth } from '../contexts/AuthContext';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type AssignedTaskStatus,
} from '../types/assigned-task';

type RelatedBoardActivity = {
  id: string;
  title: string;
  assigneeIds?: string[];
  access?: { canManageActivity: boolean };
};

type RelatedBoardTask = {
  id: string;
  title: string;
  groupId?: string;
  access?: { canManageTask: boolean };
  activities: RelatedBoardActivity[];
};

type TaskNavigationRequest = {
  taskId: string;
  requestId: number;
};

const STATUS_FILTERS: { value: '' | AssignedTaskStatus; label: string }[] = [
  { value: '', label: 'Open' },
  { value: 'TODO', label: 'To do' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'DONE', label: 'Done' },
];

function statusBadgeClass(status: AssignedTaskStatus) {
  switch (status) {
    case 'DONE':
      return 'bg-green-100 text-green-800';
    case 'IN_PROGRESS':
      return 'bg-blue-100 text-blue-800';
    case 'BLOCKED':
      return 'bg-amber-100 text-amber-800';
    default:
      return 'bg-stone-100 text-neutral-700';
  }
}

function entityLink(task: {
  entityType: string;
  lead?: { id: string; companyName: string } | null;
  client?: { id: string; name: string } | null;
}) {
  if (task.lead) {
    return (
      <Link to={`/leads/${task.lead.id}`} className="text-blue-600 hover:underline">
        Lead: {task.lead.companyName}
      </Link>
    );
  }
  if (task.client) {
    return (
      <Link to={`/clients/${task.client.id}`} className="text-blue-600 hover:underline">
        Client: {task.client.name}
      </Link>
    );
  }
  return <span className="text-mm-muted">{task.entityType}</span>;
}

export default function TasksPage() {
  const { can, user } = useAuth();
  const queryClient = useQueryClient();
  const [pageView, setPageView] = useState<'lists' | 'assigned'>('lists');
  const [view, setView] = useState<'mine' | 'team'>('mine');
  const [statusFilter, setStatusFilter] = useState<'' | AssignedTaskStatus>('');
  const [taskNavigationRequest, setTaskNavigationRequest] = useState<TaskNavigationRequest | null>(null);
  const taskNavigationCounter = useRef(0);

  const showTeam = can('tasks:read_team');

  const { data: tasks = [], isLoading, error } = useQuery({
    queryKey: ['tasks', view, statusFilter],
    queryFn: () =>
      view === 'team'
        ? getTeamTasks(statusFilter || undefined)
        : getMyTasks(statusFilter || undefined),
    enabled: can('tasks:read') && pageView === 'assigned',
  });

  const {
    data: sharedTaskBoard,
    isLoading: isLoadingSharedTaskBoard,
    error: sharedTaskBoardError,
  } = useQuery({
    queryKey: ['task-board', 'shared'],
    queryFn: () => getTaskBoard<RelatedBoardTask>(),
    enabled: can('tasks:read') && pageView === 'assigned' && view === 'mine',
  });

  const relatedBoardTasks = (sharedTaskBoard?.lists ?? []).filter(
    (task) =>
      task.access?.canManageTask ||
      task.activities.some(
        (activity) =>
          activity.access?.canManageActivity || activity.assigneeIds?.includes(user?.id ?? ''),
      ),
  );
  const groupNameById = new Map(
    (sharedTaskBoard?.groups ?? []).map((group) => [group.id, group.name]),
  );

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof updateTask>[1] }) =>
      updateTask(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const cancelMut = useMutation({
    mutationFn: cancelTask,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const canUpdateStatus = (task: { assigneeId: string }) =>
    task.assigneeId === user?.id || can('tasks:manage');

  if (!can('tasks:read')) {
    return <p className="text-sm text-red-600">You do not have access to tasks.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">Tasks</h1>
      </div>

      <Tabs
        value={pageView}
        onValueChange={(nextView) => {
          if (nextView === 'lists' || nextView === 'assigned') {
            setPageView(nextView);
          }
        }}
        className="space-y-5"
      >
        <TabsList
          aria-label="Task views"
          className="inline-flex items-center gap-1 rounded-lg border border-mm-border bg-mm-surface p-1"
        >
          <TabsTab
            value="lists"
            className="rounded-md px-3 py-1.5 text-sm text-mm-muted data-[selected]:bg-mm-bg data-[selected]:font-medium data-[selected]:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          >
            Task lists
          </TabsTab>
          <TabsTab
            value="assigned"
            className="rounded-md px-3 py-1.5 text-sm text-mm-muted data-[selected]:bg-mm-bg data-[selected]:font-medium data-[selected]:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          >
            Assigned tasks
          </TabsTab>
        </TabsList>

        <TabsPanel value="lists">
          <TaskListsBoard
            userId={user?.id ?? 'anonymous'}
            focusTaskRequest={taskNavigationRequest}
            key={user?.id ?? 'anonymous'}
          />
        </TabsPanel>

        <TabsPanel value="assigned" className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              aria-label="Task view"
              value={view}
              onValueChange={(nextView) => {
                if (nextView === 'mine' || nextView === 'team') {
                  setView(nextView);
                }
              }}
              className="relative inline-flex w-fit items-center rounded-lg border border-mm-border bg-mm-surface p-1"
            >
              <SegmentedControlIndicator className="rounded-md bg-mm-bg shadow-sm" />
              <SegmentedControlItem
                value="mine"
                className="relative inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-mm-muted transition-colors data-[checked]:font-medium data-[checked]:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                <UserRound size={16} aria-hidden="true" />
                My tasks
              </SegmentedControlItem>
              {showTeam && (
                <SegmentedControlItem
                  value="team"
                  className="relative inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-mm-muted transition-colors data-[checked]:font-medium data-[checked]:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                >
                  <UsersRound size={16} aria-hidden="true" />
                  Team
                </SegmentedControlItem>
              )}
            </SegmentedControl>

            <select
              aria-label="Filter tasks by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | AssignedTaskStatus)}
              className="rounded-md border border-mm-border bg-mm-surface px-3 py-2 text-sm"
            >
              {STATUS_FILTERS.map((f) => (
                <option key={f.label} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {view === 'mine' && (
            <section className="space-y-3 rounded-xl border border-mm-border bg-mm-surface p-4">
              <div>
                <h2 className="text-base font-semibold text-mm-text">Task lists you’re related to</h2>
                <p className="mt-1 text-sm text-mm-muted">
                  Includes tasks you can manage and tasks with activities you can manage.
                </p>
              </div>
              {isLoadingSharedTaskBoard ? (
                <p className="text-sm text-mm-muted">Loading task lists…</p>
              ) : sharedTaskBoardError ? (
                <p className="text-sm text-red-600">Failed to load task-list permissions.</p>
              ) : relatedBoardTasks.length === 0 ? (
                <p className="text-sm text-mm-muted">No task lists are assigned to you.</p>
              ) : (
                <div className="divide-y divide-mm-border rounded-lg border border-mm-border">
                  {relatedBoardTasks.map((task) => {
                    const relatedActivities = task.activities.filter(
                      (activity) => activity.access?.canManageActivity,
                    );
                    const assignedActivities = task.activities.filter((activity) =>
                      activity.assigneeIds?.includes(user?.id ?? ''),
                    );
                    const hasTaskAccess = task.access?.canManageTask === true;
                    const groupName = task.groupId
                      ? groupNameById.get(task.groupId) ?? 'Ungrouped'
                      : 'Ungrouped';

                    return (
                      <article
                        key={task.id}
                        className="flex flex-wrap items-start justify-between gap-3 bg-white px-4 py-3 first:rounded-t-lg last:rounded-b-lg"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words font-medium text-mm-text">
                            {task.title || 'Untitled task'}
                          </h3>
                          <p className="mt-0.5 text-xs text-mm-muted">Group: {groupName}</p>
                          {relatedActivities.length > 0 && (
                            <p className="mt-1 break-words text-xs text-mm-muted">
                              Activities you can manage: {relatedActivities.map((activity) => activity.title).join(', ')}
                            </p>
                          )}
                          {assignedActivities.length > 0 && (
                            <p className="mt-1 break-words text-xs text-mm-muted">
                              Activities assigned to you: {assignedActivities.map((activity) => activity.title).join(', ')}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 rounded-full bg-mm-bg px-2.5 py-1 text-xs font-medium text-mm-text">
                          {hasTaskAccess
                            ? 'Task access'
                            : relatedActivities.length > 0
                              ? 'Activity access'
                              : 'Activity assignment'}
                        </span>
                        <button
                          type="button"
                          aria-label={`Go to task ${task.title || 'Untitled task'}`}
                          onClick={() => {
                            setTaskNavigationRequest({
                              taskId: task.id,
                              requestId: ++taskNavigationCounter.current,
                            });
                            setPageView('lists');
                          }}
                          className="shrink-0 rounded-md bg-mm-accent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                        >
                          Go to task
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-mm-text">
              {view === 'mine' ? 'CRM tasks assigned to you' : 'Team CRM tasks'}
            </h2>
            {isLoading ? (
              <p className="text-sm text-mm-muted">Loading tasks…</p>
            ) : error ? (
              <p className="text-sm text-red-600">Failed to load tasks.</p>
            ) : tasks.length === 0 ? (
              <p className="text-sm text-mm-muted">
                {view === 'mine' ? 'No CRM tasks are assigned to you.' : 'No team tasks found.'}
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-mm-border bg-mm-surface">
          <table className="min-w-full text-sm">
            <thead className="border-b border-mm-border bg-mm-bg text-left text-mm-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Related to</th>
                {view === 'team' && <th className="px-4 py-3 font-medium">Assignee</th>}
                <th className="px-4 py-3 font-medium">Due</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id} className="border-b border-mm-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-mm-text">{task.title}</p>
                    {task.description && (
                      <p className="mt-0.5 text-xs text-mm-muted line-clamp-2">
                        {task.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">{entityLink(task)}</td>
                  {view === 'team' && (
                    <td className="px-4 py-3 text-mm-text">{task.assignee.name}</td>
                  )}
                  <td className="px-4 py-3 text-mm-muted">
                    {task.dueDate
                      ? new Date(task.dueDate).toLocaleDateString()
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-mm-muted">
                    {TASK_PRIORITY_LABELS[task.priority]}
                  </td>
                  <td className="px-4 py-3">
                    {canUpdateStatus(task) &&
                    task.status !== 'DONE' &&
                    task.status !== 'CANCELLED' ? (
                      <select
                        value={task.status}
                        disabled={updateMut.isPending}
                        onChange={(e) =>
                          updateMut.mutate({
                            id: task.id,
                            data: { status: e.target.value as AssignedTaskStatus },
                          })
                        }
                        className="rounded border border-mm-border bg-mm-surface px-2 py-1 text-xs"
                      >
                        <option value="TODO">To do</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="BLOCKED">Blocked</option>
                        <option value="DONE">Done</option>
                      </select>
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(task.status)}`}
                      >
                        {TASK_STATUS_LABELS[task.status]}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {can('tasks:manage') && task.status !== 'DONE' && (
                      <button
                        type="button"
                        onClick={() => cancelMut.mutate(task.id)}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
              </div>
            )}
          </section>
        </TabsPanel>
      </Tabs>
    </div>
  );
}
