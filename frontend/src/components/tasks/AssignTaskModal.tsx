import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createTask, getAssignableUsers } from '../../api/assigned-tasks';
import type {
  AssignedTaskEntityType,
  AssignedTaskPriority,
  AssignedTaskType,
} from '../../types/assigned-task';
import { TASK_PRIORITY_LABELS, TASK_TYPE_LABELS } from '../../types/assigned-task';

type AssignTaskModalProps = {
  open: boolean;
  onClose: () => void;
  entityType: AssignedTaskEntityType;
  leadId?: string;
  clientId?: string;
  meetingId?: string;
  dealId?: string;
  templates?: AssignedTaskType[];
  onSuccess?: () => void;
};

export function AssignTaskModal({
  open,
  onClose,
  entityType,
  leadId,
  clientId,
  meetingId,
  dealId,
  templates = [],
  onSuccess,
}: AssignTaskModalProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<AssignedTaskType>('CUSTOM');
  const [priority, setPriority] = useState<AssignedTaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  const { data: assignees = [] } = useQuery({
    queryKey: ['users', 'assignable'],
    queryFn: getAssignableUsers,
    enabled: open,
  });

  const createMut = useMutation({
    mutationFn: createTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      if (leadId) queryClient.invalidateQueries({ queryKey: ['lead-tasks', leadId] });
      if (clientId) queryClient.invalidateQueries({ queryKey: ['client-tasks', clientId] });
      queryClient.invalidateQueries({ queryKey: ['tasks-workload'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setTitle('');
      setDescription('');
      setType('CUSTOM');
      setPriority('MEDIUM');
      setDueDate('');
      setAssigneeId('');
      onSuccess?.();
      onClose();
    },
  });

  if (!open) return null;

  function handleTypeChange(next: AssignedTaskType) {
    setType(next);
    if (next !== 'CUSTOM' && TASK_TYPE_LABELS[next]) {
      setTitle(TASK_TYPE_LABELS[next]!);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMut.mutate({
      title,
      description: description || undefined,
      type,
      priority,
      dueDate: dueDate || undefined,
      assigneeId,
      entityType,
      leadId,
      clientId,
      meetingId,
      dealId,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl border border-mm-border bg-mm-surface p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-mm-text">Assign task</h2>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {templates.length > 0 && (
            <label className="block text-sm">
              <span className="text-mm-muted">Template</span>
              <select
                value={type}
                onChange={(e) => handleTypeChange(e.target.value as AssignedTaskType)}
                className="mt-1 w-full rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
              >
                <option value="CUSTOM">Custom</option>
                {templates.map((t) => (
                  <option key={t} value={t}>
                    {TASK_TYPE_LABELS[t] ?? t}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-sm">
            <span className="text-mm-muted">Title</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-sm">
            <span className="text-mm-muted">Instructions for assignee</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-mm-muted">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AssignedTaskPriority)}
                className="mt-1 w-full rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
              >
                {Object.entries(TASK_PRIORITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="text-mm-muted">Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="text-mm-muted">Assign to</span>
            <select
              required
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="mt-1 w-full rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm"
            >
              <option value="">Select user…</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role?.replace('_', ' ') ?? 'user'})
                </option>
              ))}
            </select>
          </label>

          {createMut.isError && (
            <p className="text-sm text-red-600">Failed to create task.</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-mm-border px-4 py-2 text-sm text-mm-text hover:bg-mm-bg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMut.isPending || !assigneeId}
              className="rounded-md bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {createMut.isPending ? 'Assigning…' : 'Assign task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
