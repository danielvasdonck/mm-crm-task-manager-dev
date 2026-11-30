import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  cancelTask,
  getClientTasks,
  getLeadTasks,
  updateTask,
} from '../../api/assigned-tasks';
import { useAuth } from '../../contexts/AuthContext';
import type {
  AssignedTaskEntityType,
  AssignedTaskStatus,
  AssignedTaskType,
} from '../../types/assigned-task';
import {
  CLIENT_TASK_TEMPLATES,
  LEAD_TASK_TEMPLATES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '../../types/assigned-task';
import { AssignTaskModal } from './AssignTaskModal';

type AssignedTasksPanelProps = {
  entityType: AssignedTaskEntityType;
  leadId?: string;
  clientId?: string;
  meetingId?: string;
  dealId?: string;
  title?: string;
};

function statusBadgeClass(status: string) {
  switch (status) {
    case 'DONE':
      return 'bg-green-100 text-green-800';
    case 'IN_PROGRESS':
      return 'bg-blue-100 text-blue-800';
    case 'BLOCKED':
      return 'bg-amber-100 text-amber-800';
    case 'CANCELLED':
      return 'bg-stone-100 text-stone-500';
    default:
      return 'bg-stone-100 text-neutral-700';
  }
}

export function AssignedTasksPanel({
  entityType,
  leadId,
  clientId,
  meetingId,
  dealId,
  title = 'Tasks',
}: AssignedTasksPanelProps) {
  const { can, user } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  const queryKey =
    leadId != null
      ? meetingId != null
        ? ['lead-tasks', leadId, meetingId]
        : ['lead-tasks', leadId]
      : clientId != null
        ? ['client-tasks', clientId]
        : ['tasks'];

  const { data: tasks = [], isLoading } = useQuery({
    queryKey,
    queryFn: () =>
      leadId != null
        ? getLeadTasks(leadId)
        : clientId != null
          ? getClientTasks(clientId)
          : Promise.resolve([]),
    enabled: leadId != null || clientId != null,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof updateTask>[1] }) =>
      updateTask(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-workload'] });
    },
  });

  const cancelMut = useMutation({
    mutationFn: cancelTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-workload'] });
    },
  });

  const isAssignee = (task: { assigneeId: string }) => task.assigneeId === user?.id;
  const canUpdateStatus = (task: { assigneeId: string }) =>
    isAssignee(task) || can('tasks:manage');

  const templates: AssignedTaskType[] =
    entityType === 'LEAD' || entityType === 'MEETING'
      ? LEAD_TASK_TEMPLATES
      : CLIENT_TASK_TEMPLATES;

  const activeTasks = tasks
    .filter((t) => t.status !== 'CANCELLED')
    .filter((t) => (meetingId ? t.meetingId === meetingId : true));

  return (
    <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-mm-text">{title}</h2>
        {can('tasks:assign') && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-md bg-mm-text px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Assign task
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-mm-muted">Loading tasks…</p>
      ) : activeTasks.length === 0 ? (
        <p className="text-sm text-mm-muted">No tasks assigned yet.</p>
      ) : (
        <ul className="space-y-3">
          {activeTasks.map((task) => (
            <li
              key={task.id}
              className="rounded-lg border border-mm-border bg-mm-bg px-4 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-mm-text">{task.title}</p>
                  {task.description && (
                    <p className="mt-1 text-sm text-mm-muted">{task.description}</p>
                  )}
                  <p className="mt-2 text-xs text-mm-muted">
                    Assigned to {task.assignee.name}
                    {task.dueDate
                      ? ` · Due ${new Date(task.dueDate).toLocaleDateString()}`
                      : ''}
                    {' · '}
                    {TASK_PRIORITY_LABELS[task.priority]}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(task.status)}`}
                >
                  {TASK_STATUS_LABELS[task.status]}
                </span>
              </div>

              {canUpdateStatus(task) &&
                task.status !== 'DONE' &&
                task.status !== 'CANCELLED' && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label className="text-xs text-mm-muted">
                      Status{' '}
                      <select
                        value={task.status}
                        disabled={updateMut.isPending}
                        onChange={(e) =>
                          updateMut.mutate({
                            id: task.id,
                            data: { status: e.target.value as AssignedTaskStatus },
                          })
                        }
                        className="ml-1 rounded border border-mm-border bg-mm-surface px-2 py-1 text-xs"
                      >
                        <option value="TODO">To do</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="BLOCKED">Blocked</option>
                        <option value="DONE">Done</option>
                      </select>
                    </label>
                  </div>
                )}

              {can('tasks:manage') && task.status !== 'DONE' && (
                <button
                  type="button"
                  onClick={() => cancelMut.mutate(task.id)}
                  disabled={cancelMut.isPending}
                  className="mt-2 text-xs font-medium text-red-600 hover:underline"
                >
                  Cancel task
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <AssignTaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        entityType={entityType}
        leadId={leadId}
        clientId={clientId}
        meetingId={meetingId}
        dealId={dealId}
        templates={templates}
      />
    </section>
  );
}
