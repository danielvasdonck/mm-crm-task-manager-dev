import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Copy, Folder, GripVertical, Info, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react';
import {
  getTaskActivityAssignees,
  getTaskBoard,
  replaceTaskBoard,
  type TaskActivityAssignee,
  type TaskActivityPermission,
  type TaskListPermission,
  type TaskListAccess,
  type TaskGroup,
} from '../../api/task-board';
import { useAuth } from '../../contexts/AuthContext';
const ActivityDescriptionEditor = lazy(() =>
  import('./ActivityDescriptionEditor').then((module) => ({
    default: module.ActivityDescriptionEditor,
  })),
);
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog';
import { Button } from '@ui-sdk/react/button';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import {
  TaskActivityTransferHandle,
  TaskActivityTransferItem,
  TaskActivityTransferList,
  TaskActivityTransferRoot,
} from './TaskActivityTransfer';
import {
  TaskListReorderHandle,
  TaskListReorderItem,
  TaskListReorderRoot,
} from './TaskListReorder';

type TaskColor = 'stone' | 'blue' | 'violet' | 'amber' | 'emerald' | 'rose';

type TaskActivityLabel = {
  title: string;
  color: TaskColor;
  customColor?: string;
};

type ActivityRosterPerson = {
  userId: string;
  name: string;
  role: TaskActivityAssignee['role'];
};

type ActivityPermissionRosterPerson = ActivityRosterPerson & {
  source: 'task' | 'activity';
};

type TaskActivity = {
  id: string;
  title: string;
  description?: string;
  descriptionHtml?: string;
  assigneeIds?: string[];
  assigneeRoster?: ActivityRosterPerson[];
  permissionRoster?: ActivityPermissionRosterPerson[];
  /** Legacy single assignment, migrated to assigneeIds when loading saved boards. */
  assigneeId?: string;
  label?: TaskActivityLabel;
  startDate?: string;
  deadlineDate?: string;
  deadlineTime?: string;
  priority?: boolean;
  completed?: boolean;
  copySourceActivityId?: string;
  access?: { canManageActivity: boolean };
  permissions?: TaskActivityPermission[];
};

type CustomTaskList = {
  id: string;
  title: string;
  activities: TaskActivity[];
  color?: TaskColor;
  customColor?: string;
  ownerId?: string;
  groupId?: string | null;
  permissions?: TaskListPermission[];
  copySourceId?: string;
  access?: TaskListAccess;
};

const UNGROUPED_TASK_GROUP = '__ungrouped__';

const TASK_COLOR_OPTIONS: { value: TaskColor; label: string; className: string }[] = [
  { value: 'stone', label: 'Stone', className: 'bg-stone-400' },
  { value: 'blue', label: 'Blue', className: 'bg-blue-500' },
  { value: 'violet', label: 'Violet', className: 'bg-violet-500' },
  { value: 'amber', label: 'Amber', className: 'bg-amber-500' },
  { value: 'emerald', label: 'Emerald', className: 'bg-emerald-500' },
  { value: 'rose', label: 'Rose', className: 'bg-rose-500' },
];

const TASK_BAR_COLORS: Record<TaskColor, string> = {
  stone: 'border-t-stone-400',
  blue: 'border-t-blue-500',
  violet: 'border-t-violet-500',
  amber: 'border-t-amber-500',
  emerald: 'border-t-emerald-500',
  rose: 'border-t-rose-500',
};

const TASK_BAR_FILL_COLORS: Record<TaskColor, string> = {
  stone: 'bg-stone-400',
  blue: 'bg-blue-500',
  violet: 'bg-violet-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
};

const TASK_LABEL_STYLES: Record<TaskColor, string> = {
  stone: 'border-stone-500 bg-stone-100',
  blue: 'border-blue-500 bg-blue-100',
  violet: 'border-violet-500 bg-violet-100',
  amber: 'border-amber-500 bg-amber-100',
  emerald: 'border-emerald-500 bg-emerald-100',
  rose: 'border-rose-500 bg-rose-100',
};

function isTaskColor(value: unknown): value is TaskColor {
  return TASK_COLOR_OPTIONS.some((option) => option.value === value);
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function getContrastingTextColor(hexColor: string): string {
  const channels = [1, 3, 5].map((offset) =>
    Number.parseInt(hexColor.slice(offset, offset + 2), 16) / 255,
  );
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '#111827' : '#ffffff';
}

function isTaskActivityLabel(value: unknown): value is TaskActivityLabel {
  return (
    typeof value === 'object' &&
    value !== null &&
    'title' in value &&
    typeof value.title === 'string' &&
    'color' in value &&
    isTaskColor(value.color) &&
    (!('customColor' in value) || value.customColor === undefined || isHexColor(value.customColor))
  );
}

function isTaskActivity(value: unknown): value is TaskActivity {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'title' in value &&
    typeof value.title === 'string' &&
    (!('description' in value) ||
      value.description === undefined ||
      typeof value.description === 'string') &&
    (!('descriptionHtml' in value) ||
      value.descriptionHtml === undefined ||
      typeof value.descriptionHtml === 'string') &&
    (!('assigneeIds' in value) ||
      value.assigneeIds === undefined ||
      (Array.isArray(value.assigneeIds) && value.assigneeIds.every((id) => typeof id === 'string'))) &&
    (!('assigneeId' in value) ||
      value.assigneeId === undefined ||
      typeof value.assigneeId === 'string') &&
    (!('label' in value) ||
      value.label === undefined ||
      isTaskActivityLabel(value.label)) &&
    (!('startDate' in value) ||
      value.startDate === undefined ||
      typeof value.startDate === 'string') &&
    (!('deadlineDate' in value) ||
      value.deadlineDate === undefined ||
      typeof value.deadlineDate === 'string') &&
    (!('deadlineTime' in value) ||
      value.deadlineTime === undefined ||
      typeof value.deadlineTime === 'string') &&
    (!('priority' in value) ||
      value.priority === undefined ||
      typeof value.priority === 'boolean') &&
    (!('completed' in value) ||
      value.completed === undefined ||
      typeof value.completed === 'boolean')
  );
}

function formatActivityDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;

  const [, yearValue, monthValue, dayValue] = match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatActivityTime(value: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return value;
  return `${match[1]}:${match[2]}`;
}

function getDeadlineStatus(
  value: string,
  today: Date,
  deadlineTime?: string,
): 'upcoming' | 'soon' | 'overdue' {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return 'upcoming';

  const [, yearValue, monthValue, dayValue] = match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const deadline = new Date(year, month - 1, day);
  if (
    deadline.getFullYear() !== year ||
    deadline.getMonth() !== month - 1 ||
    deadline.getDate() !== day
  ) {
    return 'upcoming';
  }

  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const deadlineUtc = Date.UTC(year, month - 1, day);
  const daysUntilDeadline = Math.round((deadlineUtc - todayUtc) / 86_400_000);
  const timeMatch = deadlineTime
    ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(deadlineTime)
    : null;

  if (daysUntilDeadline < 0) return 'overdue';
  if (daysUntilDeadline === 0 && timeMatch) {
    const [, hourValue, minuteValue] = timeMatch;
    const deadlineMoment = new Date(
      year,
      month - 1,
      day,
      Number(hourValue),
      Number(minuteValue),
    );
    if (deadlineMoment.getTime() < today.getTime()) return 'overdue';
  }
  if (daysUntilDeadline <= 2) return 'soon';
  return 'upcoming';
}

function isCustomTaskList(value: unknown): value is CustomTaskList {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'title' in value &&
    typeof value.title === 'string' &&
    'activities' in value &&
    Array.isArray(value.activities) &&
    value.activities.every(isTaskActivity)
  );
}

function readTaskLists(storageKey: string): CustomTaskList[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(value)
      ? value.filter(isCustomTaskList).map((list) => ({
          ...list,
          activities: list.activities.map((activity) => {
            const { assigneeId: legacyAssigneeId, ...currentActivity } = activity;
            return {
              ...currentActivity,
              assigneeIds:
                activity.assigneeIds ?? (legacyAssigneeId ? [legacyAssigneeId] : undefined),
            };
          }),
        }))
      : [];
  } catch {
    return [];
  }
}

function AutoGrowingTextarea({
  value,
  onValueChange,
  placeholder,
  className,
  disabled = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  className: string;
  disabled?: boolean;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    const styles = window.getComputedStyle(textarea);
    const borderHeight =
      Number.parseFloat(styles.borderTopWidth) + Number.parseFloat(styles.borderBottomWidth);
    textarea.style.height = `${textarea.scrollHeight + borderHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      rows={1}
      value={value}
      onChange={(event) => onValueChange(event.currentTarget.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
    />
  );
}

function ActivityDateStatusSettings({
  activity,
  showStartDate,
  onShowStartDateChange,
  onStartDateChange,
  onDeadlineDateChange,
  onDeadlineTimeChange,
  onCompletionChange,
}: {
  activity: TaskActivity;
  showStartDate: boolean;
  onShowStartDateChange: (show: boolean) => void;
  onStartDateChange: (date: string) => void;
  onDeadlineDateChange: (date: string) => void;
  onDeadlineTimeChange: (time: string) => void;
  onCompletionChange: (completed: boolean) => void;
}) {
  return (
    <section className="space-y-4 border-t border-mm-border pt-4">
      <h3 className="text-sm font-semibold text-mm-text">Dates and status</h3>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-mm-text">Activity dates</legend>
        <p className="text-xs text-mm-muted">
          Dates are optional and appear on the activity card when set.
        </p>
        {showStartDate ? (
          <Field className="gap-1.5">
            <FieldLabel className="text-sm font-medium text-mm-text">
              Start date <span className="font-normal text-mm-muted">(optional)</span>
            </FieldLabel>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={activity.startDate ?? ''}
                max={activity.deadlineDate || undefined}
                onValueChange={onStartDateChange}
                className="h-10 min-w-0 flex-1 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text [color-scheme:light]"
              />
              <Button
                type="button"
                onClick={() => {
                  if (activity.startDate) onStartDateChange('');
                  onShowStartDateChange(false);
                }}
                aria-label={activity.startDate ? 'Clear activity start date' : 'Cancel adding start date'}
                className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                {activity.startDate ? 'Clear' : 'Cancel'}
              </Button>
            </div>
            {activity.deadlineDate && (
              <p className="text-xs text-mm-muted">
                The start date must be on or before the deadline.
              </p>
            )}
          </Field>
        ) : (
          <Button
            type="button"
            onClick={() => onShowStartDateChange(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          >
            <Plus size={15} aria-hidden="true" />
            Add start date
          </Button>
        )}
        <Field className="gap-1.5">
          <FieldLabel className="text-sm font-medium text-mm-text">Deadline</FieldLabel>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={activity.deadlineDate ?? ''}
              min={activity.startDate || undefined}
              onValueChange={onDeadlineDateChange}
              className="h-10 min-w-0 flex-1 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text [color-scheme:light]"
            />
            {activity.deadlineDate && (
              <Button
                type="button"
                onClick={() => onDeadlineDateChange('')}
                aria-label="Clear activity deadline"
                className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                Clear
              </Button>
            )}
          </div>
        </Field>
        {activity.deadlineDate && (
          <Field className="gap-1.5">
            <FieldLabel className="text-sm font-medium text-mm-text">
              Deadline time <span className="font-normal text-mm-muted">(optional)</span>
            </FieldLabel>
            <div className="flex items-center gap-2">
              <Input
                type="time"
                step={60}
                value={activity.deadlineTime ?? ''}
                onValueChange={onDeadlineTimeChange}
                className="h-10 min-w-0 flex-1 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text [color-scheme:light]"
              />
              {activity.deadlineTime && (
                <Button
                  type="button"
                  onClick={() => onDeadlineTimeChange('')}
                  aria-label="Clear activity deadline time"
                  className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                >
                  Clear
                </Button>
              )}
            </div>
          </Field>
        )}
      </fieldset>
      <Button
        type="button"
        aria-pressed={activity.completed ?? false}
        onClick={() => onCompletionChange(!activity.completed)}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${activity.completed ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100' : 'border-mm-border bg-white text-mm-text hover:bg-mm-bg'}`}
      >
        <Check size={15} aria-hidden="true" />
        {activity.completed ? 'Mark as unfinished' : 'Mark as finished'}
      </Button>
    </section>
  );
}

function ActivityPermissionsSettings({
  listId,
  activity,
  activityIndex,
  taskPermissions,
  taskOwnerId,
  users,
  isLoading,
  isError,
  canManage,
  onPermissionChange,
}: {
  listId: string;
  activity: TaskActivity;
  activityIndex: number;
  taskPermissions: TaskListPermission[];
  taskOwnerId?: string;
  users: TaskActivityAssignee[];
  isLoading: boolean;
  isError: boolean;
  canManage: boolean;
  onPermissionChange: (
    listId: string,
    activityId: string,
    userId: string,
    allowed: boolean,
  ) => void;
}) {
  const assignableUsers = users.filter((candidate) => candidate.role !== 'SUPER_ADMIN');
  const taskPermissionByUser = new Map(taskPermissions.map((permission) => [permission.userId, permission]));
  const taskOwner = assignableUsers.find(
    (candidate) => candidate.id === taskOwnerId && candidate.role === 'ADMIN',
  );
  const taskManagers = assignableUsers.filter((candidate) => {
    const override = taskPermissionByUser.get(candidate.id);
    if (override) return override.canManageTask;
    return candidate.id === taskOwner?.id;
  });
  const taskManagerIds = new Set(taskManagers.map((candidate) => candidate.id));
  const inheritedUsers = taskManagers.filter(
    (candidate) =>
      !activity.permissions?.some(
        (permission) => permission.userId === candidate.id && !permission.canManageActivity,
      ),
  );
  const assignedUsers = assignableUsers.filter(
    (candidate) =>
      !taskManagerIds.has(candidate.id) &&
      activity.permissions?.some(
        (permission) => permission.userId === candidate.id && permission.canManageActivity,
      ),
  );
  const assignedIds = new Set([
    ...inheritedUsers.map((candidate) => candidate.id),
    ...assignedUsers.map((candidate) => candidate.id),
  ]);
  const availableUsers = assignableUsers.filter((candidate) => !assignedIds.has(candidate.id));

  return (
    <section className="space-y-4 rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold text-mm-text">Activity permissions</h3>
        <p className="mt-1 text-xs text-mm-muted">
          Direct permissions apply only to “{activity.title || `Activity ${activityIndex + 1}`}”.
          Task permission holders inherit activity access and are managed in Task settings.
        </p>
      </div>
      {canManage ? (
        isLoading ? (
          <p className="text-sm text-mm-muted">Loading CRM users…</p>
        ) : isError ? (
          <p className="text-sm text-red-700">Could not load CRM users.</p>
        ) : assignableUsers.length === 0 ? (
          <p className="text-sm text-mm-muted">No active admins or team users are available.</p>
        ) : (
          <div className="space-y-3 rounded-lg border border-mm-border bg-white p-3">
            <div>
              <h4 className="text-sm font-semibold text-mm-text">Manage this activity</h4>
              <p className="mt-1 text-xs text-mm-muted">
                Includes editing, reordering, moving, and deleting this activity.
              </p>
            </div>
            <div className="space-y-2">
              {inheritedUsers.length > 0 && (
                <div className="space-y-2">
                  <h5 className="text-xs font-semibold uppercase tracking-wide text-mm-muted">
                    Inherited from task
                  </h5>
                  {inheritedUsers.map((candidate) => (
                    <div
                      key={candidate.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-mm-text">{candidate.name}</p>
                        <p className="text-xs text-mm-muted">
                          {candidate.id === taskOwner?.id
                            ? 'Has access through task ownership.'
                            : 'Has permissions through this task.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPermissionChange(listId, activity.id, candidate.id, false)}
                        aria-label={`Revoke ${candidate.name}'s access to this activity`}
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-mm-muted transition-colors hover:bg-white hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {assignedUsers.map((candidate) => (
                <div
                  key={candidate.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-mm-border bg-mm-bg px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-mm-text">{candidate.name}</p>
                    <p className="text-xs text-mm-muted">
                      {candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPermissionChange(listId, activity.id, candidate.id, false)}
                    aria-label={`Remove ${candidate.name} from this activity`}
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-mm-muted transition-colors hover:bg-white hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
              {inheritedUsers.length === 0 &&
                assignedUsers.length === 0 && (
                <p className="rounded-md border border-dashed border-mm-border px-2.5 py-3 text-xs text-mm-muted">
                  No people added yet.
                </p>
              )}
            </div>
            <select
              value=""
              aria-label="Assign a person to this activity"
              onChange={(event) => {
                if (event.currentTarget.value) {
                  onPermissionChange(listId, activity.id, event.currentTarget.value, true);
                }
              }}
              disabled={availableUsers.length === 0}
              className="h-10 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">+ Add person</option>
              {availableUsers.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name} ({candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'})
                </option>
              ))}
            </select>
          </div>
        )
      ) : (
        <div className="space-y-2 rounded-lg border border-mm-border bg-white p-3">
          <h4 className="text-sm font-semibold text-mm-text">People who can manage this activity</h4>
          {activity.permissionRoster?.length ? (
            activity.permissionRoster.map((candidate) => (
              <div
                key={candidate.userId}
                className="flex items-center justify-between gap-2 rounded-md border border-mm-border bg-mm-bg px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-mm-text">{candidate.name}</p>
                  <p className="text-xs text-mm-muted">
                    {candidate.source === 'task'
                      ? 'Has permissions through this task.'
                      : 'Has direct permission for this activity.'}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-mm-muted">
                  {candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'}
                </span>
              </div>
            ))
          ) : (
            <p className="rounded-md border border-dashed border-mm-border px-2.5 py-3 text-xs text-mm-muted">
              No one currently has permission to manage this activity.
            </p>
          )}
          <p className="text-xs text-mm-muted">Only a Super Admin can change these permissions.</p>
        </div>
      )}
    </section>
  );
}

function ActivityAssignmentsSettings({
  listId,
  activity,
  users,
  isLoading,
  isError,
  canManage,
  onAssignmentChange,
}: {
  listId: string;
  activity: TaskActivity;
  users: TaskActivityAssignee[];
  isLoading: boolean;
  isError: boolean;
  canManage: boolean;
  onAssignmentChange: (
    listId: string,
    activityId: string,
    userId: string,
    assigned: boolean,
  ) => void;
}) {
  const activityName = activity.title || 'Untitled activity';
  const assignedIds = new Set(activity.assigneeIds ?? []);
  const usersById = new Map(users.map((candidate) => [candidate.id, candidate]));
  const rosterById = new Map((activity.assigneeRoster ?? []).map((candidate) => [candidate.userId, candidate]));
  const assignedUsers = [...assignedIds].flatMap((userId) => {
    const user = usersById.get(userId);
    if (user) return [user];
    const rosterPerson = rosterById.get(userId);
    return rosterPerson
      ? [{ id: rosterPerson.userId, name: rosterPerson.name, role: rosterPerson.role }]
      : [];
  });
  const availableUsers = users.filter((candidate) => !assignedIds.has(candidate.id));

  return (
    <section className="space-y-4 rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold text-mm-text">Assigned people</h3>
        <p className="mt-1 text-xs text-mm-muted">
          Assigning someone relates them to this activity. It does not grant permission to edit it.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {assignedUsers.length > 0 ? (
          assignedUsers.map((candidate) => (
            <span
              key={candidate.id}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-mm-border bg-white py-1 pl-2.5 pr-1 text-xs text-mm-text"
              title={candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'}
            >
              <span className="truncate">{candidate.name}</span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => onAssignmentChange(listId, activity.id, candidate.id, false)}
                  aria-label={`Remove ${candidate.name} from ${activityName}`}
                  className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-mm-muted transition-colors hover:bg-mm-bg hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </span>
          ))
        ) : (
          <p className="text-xs text-mm-muted">No people assigned yet.</p>
        )}
      </div>
      {canManage && (
        isLoading ? (
          <p className="text-xs text-mm-muted">Loading people you can assign…</p>
        ) : isError ? (
          <p className="text-xs text-red-700">Could not load people you can assign.</p>
        ) : users.length === 0 ? (
          <p className="text-xs text-mm-muted">No active admins or team users are available.</p>
        ) : (
          <select
            value=""
            aria-label={`Assign a person to ${activityName}`}
            onChange={(event) => {
              if (event.currentTarget.value) {
                onAssignmentChange(listId, activity.id, event.currentTarget.value, true);
              }
            }}
            disabled={availableUsers.length === 0}
            className="h-9 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="">+ Assign a person</option>
            {availableUsers.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} ({candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'})
              </option>
            ))}
          </select>
        )
      )}
    </section>
  );
}

function TaskPermissionsSettings({
  list,
  users,
  isLoading,
  isError,
  canManage,
  onPermissionChange,
}: {
  list: CustomTaskList;
  users: TaskActivityAssignee[];
  isLoading: boolean;
  isError: boolean;
  canManage: boolean;
  onPermissionChange: (listId: string, userId: string, allowed: boolean) => void;
}) {
  const assignableUsers = users.filter((candidate) => candidate.role !== 'SUPER_ADMIN');
  const taskOwner = assignableUsers.find(
    (candidate) => candidate.id === list.ownerId && candidate.role === 'ADMIN',
  );
  const ownerOverride = list.permissions?.find(
    (permission) => permission.userId === taskOwner?.id,
  );
  const ownerAccessRevoked = Boolean(taskOwner && ownerOverride?.canManageTask === false);
  const assignedUsers = assignableUsers.filter(
    (candidate) =>
      candidate.id !== taskOwner?.id &&
      list.permissions?.some(
        (permission) => permission.userId === candidate.id && permission.canManageTask,
      ),
  );
  const assignedIds = new Set([
    ...assignedUsers.map((candidate) => candidate.id),
    ...(taskOwner && !ownerAccessRevoked ? [taskOwner.id] : []),
  ]);
  const availableUsers = assignableUsers.filter((candidate) => !assignedIds.has(candidate.id));

  return (
    <section className="space-y-4 rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold text-mm-text">Task permissions</h3>
        <p className="mt-1 text-xs text-mm-muted">
          Task managers can edit the title and bar colour, copy or delete this task, and manage its existing activity settings. This does not grant permission to add activities.
        </p>
      </div>
      {canManage ? (
        isLoading ? (
          <p className="text-sm text-mm-muted">Loading CRM users…</p>
        ) : isError ? (
          <p className="text-sm text-red-700">Could not load CRM users.</p>
        ) : assignableUsers.length === 0 ? (
          <p className="text-sm text-mm-muted">No active admins or team users are available.</p>
        ) : (
          <div className="space-y-3 rounded-lg border border-mm-border bg-white p-3">
            <div>
              <h4 className="text-sm font-semibold text-mm-text">Can manage this task</h4>
              <p className="mt-1 text-xs text-mm-muted">
                Select admins or team users to grant access to this task and its activity settings.
              </p>
            </div>
            <div className="space-y-2">
              {taskOwner && !ownerAccessRevoked && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-mm-text">{taskOwner.name}</p>
                    <p className="text-xs text-mm-muted">Task owner has automatic permissions.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPermissionChange(list.id, taskOwner.id, false)}
                    aria-label={`Revoke ${taskOwner.name}'s task permissions`}
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-mm-muted transition-colors hover:bg-white hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              {assignedUsers.map((candidate) => (
                <div
                  key={candidate.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-mm-border bg-mm-bg px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-mm-text">{candidate.name}</p>
                    <p className="text-xs text-mm-muted">
                      {candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPermissionChange(list.id, candidate.id, false)}
                    aria-label={`Remove ${candidate.name} from this task`}
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-mm-muted transition-colors hover:bg-white hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
              {assignedUsers.length === 0 && !taskOwner && (
                <p className="rounded-md border border-dashed border-mm-border px-2.5 py-3 text-xs text-mm-muted">
                  No additional people added yet.
                </p>
              )}
            </div>
            <select
              value=""
              aria-label="Assign a person to this task"
              onChange={(event) => {
                if (event.currentTarget.value) {
                  onPermissionChange(list.id, event.currentTarget.value, true);
                }
              }}
              disabled={availableUsers.length === 0}
              className="h-10 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">+ Add person</option>
              {availableUsers.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name} ({candidate.role === 'ADMIN' ? 'Agency Admin' : 'Team User'})
                </option>
              ))}
            </select>
          </div>
        )
      ) : (
        <p className="rounded-md border border-dashed border-mm-border bg-white px-3 py-3 text-sm text-mm-muted">
          A Super Admin manages permissions for this task.
        </p>
      )}
    </section>
  );
}

function TaskListCard({
  list,
  activities,
  groups,
  index,
  currentDate,
  onTitleChange,
  onAddActivity,
  onRemoveActivity,
  onActivityTitleChange,
  onActivityDescriptionChange,
  onActivityPriorityChange,
  onActivityCompletionChange,
  onActivityLabelChange,
  onActivityStartDateChange,
  onActivityDeadlineDateChange,
  onActivityDeadlineTimeChange,
  onActivityLabelColorChange,
  onActivityCustomLabelColorChange,
  onActivityPermissionChange,
  onActivityAssigneeChange,
  onTaskPermissionChange,
  onColorChange,
  onCustomColorChange,
  onGroupChange,
  onDuplicate,
  onDelete,
  assignableUsers,
  canManageActivityPermissions,
  canManageTaskPermissions,
  canCreateActivities,
  canManageTask,
  canReorderTask,
  isLoadingAssignableUsers,
  isAssignableUsersError,
}: {
  list: CustomTaskList;
  activities: TaskActivity[];
  groups: TaskGroup[];
  index: number;
  currentDate: Date;
  onTitleChange: (id: string, title: string) => void;
  onAddActivity: (listId: string, title: string) => void;
  onRemoveActivity: (listId: string, activityId: string) => void;
  onActivityTitleChange: (listId: string, activityId: string, title: string) => void;
  onActivityDescriptionChange: (listId: string, activityId: string, descriptionHtml: string) => void;
  onActivityPriorityChange: (listId: string, activityId: string, priority: boolean) => void;
  onActivityCompletionChange: (listId: string, activityId: string, completed: boolean) => void;
  onActivityLabelChange: (listId: string, activityId: string, title: string) => void;
  onActivityStartDateChange: (listId: string, activityId: string, date: string) => void;
  onActivityDeadlineDateChange: (listId: string, activityId: string, date: string) => void;
  onActivityDeadlineTimeChange: (listId: string, activityId: string, time: string) => void;
  onActivityLabelColorChange: (listId: string, activityId: string, color: TaskColor) => void;
  onActivityCustomLabelColorChange: (listId: string, activityId: string, color: string) => void;
  onActivityPermissionChange: (
    listId: string,
    activityId: string,
    userId: string,
    allowed: boolean,
  ) => void;
  onActivityAssigneeChange: (
    listId: string,
    activityId: string,
    userId: string,
    assigned: boolean,
  ) => void;
  onTaskPermissionChange: (listId: string, userId: string, allowed: boolean) => void;
  onColorChange: (listId: string, color: TaskColor) => void;
  onCustomColorChange: (listId: string, color: string) => void;
  onGroupChange: (listId: string, groupId: string | null) => void;
  onDuplicate: (listId: string) => void;
  onDelete: (listId: string) => void;
  assignableUsers: TaskActivityAssignee[];
  canManageActivityPermissions: boolean;
  canManageTaskPermissions: boolean;
  canCreateActivities: boolean;
  canManageTask: boolean;
  canReorderTask: boolean;
  isLoadingAssignableUsers: boolean;
  isAssignableUsersError: boolean;
}) {
  const taskPanelRef = useRef<HTMLElement | null>(null);
  const taskPanelAnimationRef = useRef<Animation | null>(null);
  const taskPanelLeftRef = useRef<number | null>(null);
  const taskPanelWasGrabbedRef = useRef(false);

  useLayoutEffect(() => {
    const panel = taskPanelRef.current;
    if (!panel) return;

    taskPanelAnimationRef.current?.cancel();
    taskPanelAnimationRef.current = null;

    const isGrabbed = Boolean(panel.closest('.task-list-reorder-item[data-grabbed]'));
    const nextLeft = panel.getBoundingClientRect().left;
    const previousLeft = taskPanelLeftRef.current;
    const movedBy = previousLeft === null ? 0 : previousLeft - nextLeft;

    if (
      !isGrabbed &&
      !taskPanelWasGrabbedRef.current &&
      Math.abs(movedBy) > 1 &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      taskPanelAnimationRef.current = panel.animate(
        [
          { transform: `translateX(${movedBy}px)` },
          { transform: 'translateX(0)' },
        ],
        {
          duration: 240,
          easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
        },
      );
      taskPanelAnimationRef.current.onfinish = () => {
        taskPanelAnimationRef.current = null;
      };
      taskPanelAnimationRef.current.oncancel = () => {
        taskPanelAnimationRef.current = null;
      };
    }

    taskPanelLeftRef.current = nextLeft;
    taskPanelWasGrabbedRef.current = isGrabbed;

    return () => {
      taskPanelLeftRef.current = panel.getBoundingClientRect().left;
      taskPanelWasGrabbedRef.current = Boolean(
        panel.closest('.task-list-reorder-item[data-grabbed]'),
      );
    };
  });

  useEffect(
    () => () => {
      taskPanelAnimationRef.current?.cancel();
    },
    [],
  );

  const [isAddingActivity, setIsAddingActivity] = useState(false);
  const [activityTitle, setActivityTitle] = useState('');
  const [showStartDateByActivity, setShowStartDateByActivity] = useState<Record<string, boolean>>({});
  const taskColor = isTaskColor(list.color) ? list.color : 'stone';
  const taskCustomColor = isHexColor(list.customColor) ? list.customColor : undefined;

  function submitActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreateActivities) return;
    const title = activityTitle.trim();
    if (!title) return;
    onAddActivity(list.id, title);
    setActivityTitle('');
    setIsAddingActivity(false);
  }

  return (
    <article
      ref={taskPanelRef}
      data-task-list-id={list.id}
      className="h-full w-full overflow-hidden rounded-xl border border-mm-border bg-mm-surface shadow-sm"
    >
      <TaskListReorderHandle
        value={list.id}
        disabled={!canReorderTask}
        aria-label={`Reorder ${list.title || `task ${index + 1}`}`}
        aria-describedby="task-list-reorder-help"
        title="Drag to reorder"
        className={`relative z-10 block h-3 w-full cursor-grab touch-none select-none rounded-t-xl ${taskCustomColor ? '' : TASK_BAR_FILL_COLORS[taskColor]} transition-[height] duration-200 ease-in-out hover:h-4 focus-visible:h-4 data-[grabbed]:h-4 data-[grabbed]:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent`}
        style={taskCustomColor ? { backgroundColor: taskCustomColor } : undefined}
      >
        <span className="sr-only">Drag to reorder this task</span>
      </TaskListReorderHandle>
      <header className="flex items-start gap-2 border-b border-mm-border px-3 py-3">
        <Field className="min-w-0 flex-1 gap-0">
          <FieldLabel className="sr-only">Task {index + 1} title</FieldLabel>
          <AutoGrowingTextarea
            value={list.title}
            onValueChange={(title) => onTitleChange(list.id, title)}
            placeholder="Task title"
            disabled={!canManageTask}
            className="block min-h-9 w-full resize-none overflow-hidden break-words border-0 bg-transparent px-2 py-1.5 font-semibold leading-5 text-mm-text placeholder:text-mm-muted caret-mm-text shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          />
        </Field>

        <Dialog>
          <DialogTrigger
            disabled={!canManageTask}
            aria-label={`Open settings for task ${index + 1}`}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-mm-accent text-white transition-colors hover:bg-neutral-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          >
            <Settings2 size={17} aria-hidden="true" />
          </DialogTrigger>
          <DialogBackdrop />
          <DialogContent
            className={`max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-5xl space-y-5 overflow-y-auto rounded-xl border border-mm-border border-t-[6px] ${TASK_BAR_COLORS[taskColor]} bg-mm-surface p-6 shadow-xl`}
            style={taskCustomColor ? { borderTopColor: taskCustomColor } : undefined}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <DialogTitle className="text-lg font-semibold text-mm-text">Task settings</DialogTitle>
                <DialogDescription className="text-sm text-mm-muted">
                  Update its title, bar colour, or group; manage access; or make a copy.
                </DialogDescription>
              </div>
              <DialogClose
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-mm-border bg-white px-3 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                Back
              </DialogClose>
            </div>

            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(18rem,0.9fr)]">
              <div className="space-y-5">
                <Field className="gap-1.5">
                  <FieldLabel className="text-sm font-medium text-mm-text">Task title</FieldLabel>
                  <AutoGrowingTextarea
                    value={list.title}
                    onValueChange={(title) => onTitleChange(list.id, title)}
                    placeholder="Task title"
                    disabled={!canManageTask}
                    className="block min-h-10 w-full resize-none overflow-hidden break-words rounded-md border border-mm-border bg-white px-3 py-2 text-sm leading-5 text-mm-text placeholder:text-mm-muted caret-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                  />
                </Field>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-mm-text">Task bar colour</legend>
                  <select
                    value={taskCustomColor ? 'custom' : taskColor}
                    aria-label="Task bar colour"
                    disabled={!canManageTask}
                    onChange={(event) => {
                      if (isTaskColor(event.currentTarget.value)) {
                        onColorChange(list.id, event.currentTarget.value);
                      }
                    }}
                    className="h-10 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {taskCustomColor && <option value="custom">Custom colour selected</option>}
                    {TASK_COLOR_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      aria-label="Choose a custom task bar colour"
                      aria-pressed={Boolean(taskCustomColor)}
                      disabled={!canManageTask}
                      onClick={(event) => {
                        const picker = event.currentTarget.nextElementSibling;
                        if (picker instanceof HTMLInputElement) picker.click();
                      }}
                      className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm text-mm-text transition-none hover:bg-mm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent disabled:cursor-not-allowed disabled:opacity-60 ${taskCustomColor ? 'border-mm-accent bg-mm-bg font-medium' : 'border-mm-border bg-white'}`}
                    >
                      <span
                        className="size-3 rounded-full border border-mm-border"
                        style={{ backgroundColor: taskCustomColor ?? '#ffffff' }}
                        aria-hidden="true"
                      />
                      Custom colour
                      {taskCustomColor && <Check size={15} aria-hidden="true" />}
                    </Button>
                    <input
                      type="color"
                      aria-label="Custom task bar colour"
                      value={taskCustomColor ?? '#3b82f6'}
                      onChange={(event) => onCustomColorChange(list.id, event.currentTarget.value)}
                      disabled={!canManageTask}
                      tabIndex={-1}
                      className="sr-only"
                    />
                  </div>
                </fieldset>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-mm-text">Task group</legend>
                  <select
                    value={list.groupId ?? ''}
                    aria-label="Task group"
                    disabled={!canManageTask}
                    onChange={(event) =>
                      onGroupChange(list.id, event.currentTarget.value || null)
                    }
                    className="h-10 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">Ungrouped</option>
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>{group.name}</option>
                    ))}
                  </select>
                  <p className="text-xs text-mm-muted">Group names are managed by a Super Admin.</p>
                </fieldset>

                {canManageTask && (
                  <div className="space-y-2 border-t border-mm-border pt-4">
                    <p className="text-sm font-medium text-mm-text">Task actions</p>
                    <DialogClose
                      onClick={() => onDuplicate(list.id)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                    >
                      <Copy size={15} aria-hidden="true" />
                      Copy task
                    </DialogClose>

                    <AlertDialog>
                      <AlertDialogTrigger
                        className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Delete task
                      </AlertDialogTrigger>
                      <AlertDialogBackdrop />
                      <AlertDialogContent className="max-w-md rounded-xl border border-mm-border bg-mm-surface p-6 shadow-xl">
                        <div className="space-y-2">
                          <AlertDialogTitle className="text-lg font-semibold text-mm-text">
                            Delete this task?
                          </AlertDialogTitle>
                          <AlertDialogDescription className="text-sm text-mm-muted">
                            “{list.title || `Task ${index + 1}`}” and its activities will be removed from the shared task board.
                          </AlertDialogDescription>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                          <AlertDialogClose className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent">
                            Keep task
                          </AlertDialogClose>
                          <AlertDialogClose
                            value="confirm"
                            data-agent-confirm={`Deletes task ${index + 1} and all its activities from the shared task board`}
                            onClick={() => onDelete(list.id)}
                            className="rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                          >
                            Delete task
                          </AlertDialogClose>
                        </div>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
              </div>

              <TaskPermissionsSettings
                list={list}
                users={assignableUsers}
                isLoading={isLoadingAssignableUsers}
                isError={isAssignableUsersError}
                canManage={canManageTaskPermissions}
                onPermissionChange={onTaskPermissionChange}
              />
            </div>
          </DialogContent>
        </Dialog>
      </header>

      <div className="p-3">
        <TaskActivityTransferList
          value={list.id}
          aria-label={`Activities in ${list.title || `task ${index + 1}`}`}
          className="m-0 min-h-12 list-none space-y-2 p-0"
        >
          {activities.length > 0 ? (
            activities.map((activity, activityIndex) => {
              const canManageThisActivity = activity.access?.canManageActivity ?? false;
              const labelColor = isTaskColor(activity.label?.color)
                ? activity.label.color
                : 'blue';
              const customLabelColor = isHexColor(activity.label?.customColor)
                ? activity.label.customColor
                : undefined;
              const customLabelStyle = customLabelColor
                ? {
                    backgroundColor: customLabelColor,
                    borderLeftColor: customLabelColor,
                    color: getContrastingTextColor(customLabelColor),
                  }
                : undefined;
              const showStartDate =
                Boolean(activity.startDate) || showStartDateByActivity[activity.id] === true;
              const deadlineStatus = activity.deadlineDate
                ? getDeadlineStatus(activity.deadlineDate, currentDate, activity.deadlineTime)
                : undefined;

              return (
                <TaskActivityTransferItem
                  key={activity.id}
                  value={activity.id}
                  className={`task-activity-transfer-item relative flex items-start gap-2 rounded-lg border border-mm-border bg-mm-bg px-3 pt-3 ${activity.completed ? 'pb-7 ring-2 ring-emerald-600' : 'pb-3'}`}
                >
                  <TaskActivityTransferHandle
                    value={activity.id}
                    disabled={!canManageThisActivity}
                    aria-label={`Move ${activity.title || `activity ${activityIndex + 1}`}`}
                    aria-describedby="task-activity-transfer-help"
                    title="Drag to reorder or move to another task"
                    className="-mt-0.5 inline-flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-mm-muted hover:bg-white hover:text-mm-text active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                  >
                    <GripVertical size={15} aria-hidden="true" />
                  </TaskActivityTransferHandle>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="break-words text-sm text-mm-text">
                      {activity.title}
                      {activity.priority && (
                        <span
                          role="img"
                          aria-label="High priority"
                          title="High priority"
                          className="ml-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-red-100 align-middle text-[11px] font-bold leading-none text-red-900"
                        >
                          !
                        </span>
                      )}
                    </p>
                    {activity.label?.title.trim() && (
                      <div
                        className={`w-full break-words rounded-sm border-l-4 px-2 py-1 text-xs font-medium text-mm-text ${TASK_LABEL_STYLES[labelColor]}`}
                        style={customLabelStyle}
                      >
                        {activity.label.title}
                      </div>
                    )}
                    {(activity.startDate || activity.deadlineDate) && (
                      <div className="flex flex-wrap gap-2 text-xs text-mm-muted">
                        {activity.startDate && (
                          <span className="rounded bg-white px-2 py-1">
                            Starts {formatActivityDate(activity.startDate)}
                          </span>
                        )}
                        {activity.deadlineDate && (
                          <span
                            className={`rounded px-2 py-1 ${
                              deadlineStatus === 'overdue'
                                ? 'bg-red-100 text-red-800'
                                : deadlineStatus === 'soon'
                                  ? 'bg-orange-100 text-orange-900'
                                  : 'bg-white text-mm-muted'
                            }`}
                          >
                            <span className="block">
                              {deadlineStatus === 'overdue'
                                ? 'Overdue'
                                : deadlineStatus === 'soon'
                                  ? 'Due soon'
                                  : 'Due'}{' '}
                              {formatActivityDate(activity.deadlineDate)}
                            </span>
                            {activity.deadlineTime && (
                              <span className="mt-0.5 block font-medium">
                                {formatActivityTime(activity.deadlineTime)}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <Dialog>
                    <DialogTrigger
                      aria-label={`Open settings for activity ${activityIndex + 1} in task ${index + 1}`}
                      className="-mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-mm-accent text-white transition-colors hover:bg-neutral-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                    >
                      <Info size={15} aria-hidden="true" />
                    </DialogTrigger>
                    <DialogBackdrop />
                    <DialogContent className="max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-[88rem] space-y-5 overflow-y-auto rounded-xl border border-mm-border bg-mm-surface p-5 shadow-xl">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <DialogTitle className="text-lg font-semibold text-mm-text">
                            Activity settings
                          </DialogTitle>
                          <DialogDescription className="text-sm text-mm-muted">
                            Edit this activity and add an optional client or other label.
                          </DialogDescription>
                        </div>
                        <DialogClose className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-mm-border bg-white px-3 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent">
                          Back
                        </DialogClose>
                      </div>

                      {!canManageThisActivity && (
                        <p className="rounded-md border border-mm-border bg-mm-bg px-3 py-2 text-sm text-mm-muted">
                          You can view these activity details, but don’t have permission to edit them.
                        </p>
                      )}
                      <fieldset disabled={!canManageThisActivity} className="contents">
                      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[minmax(20rem,1fr)_minmax(26rem,1fr)_minmax(26rem,1fr)] 2xl:grid-cols-[minmax(20rem,1fr)_minmax(31rem,1fr)_minmax(31rem,1fr)]">
                        <section className="space-y-4 rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm">
                          <h3 className="text-sm font-semibold text-mm-text">Activity details</h3>
                      <Field className="gap-1.5">
                        <FieldLabel className="text-sm font-medium text-mm-text">
                          Activity name
                        </FieldLabel>
                        <Input
                          value={activity.title}
                          onValueChange={(title) =>
                            onActivityTitleChange(list.id, activity.id, title)
                          }
                          placeholder="Activity name"
                          className="h-10 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text placeholder:text-mm-muted caret-mm-text"
                        />
                      </Field>

                      <label className="flex cursor-pointer items-center gap-3 rounded-md border border-mm-border bg-white px-3 py-2.5 text-sm text-mm-text transition-colors hover:bg-mm-bg">
                        <input
                          type="checkbox"
                          checked={activity.priority ?? false}
                          onChange={(event) =>
                            onActivityPriorityChange(
                              list.id,
                              activity.id,
                              event.currentTarget.checked,
                            )
                          }
                          aria-label="Mark activity as high priority"
                          className="size-4 rounded border-mm-border accent-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                        />
                        <span className="flex-1">High priority</span>
                        <span
                          aria-hidden="true"
                          className="inline-flex size-5 items-center justify-center rounded-full bg-red-100 text-xs font-bold leading-none text-red-900"
                        >
                          !
                        </span>
                      </label>

                      <Field className="gap-1.5">
                        <FieldLabel className="text-sm font-medium text-mm-text">
                          Client
                        </FieldLabel>
                        <Input
                          value={activity.label?.title ?? ''}
                          onValueChange={(title) =>
                            onActivityLabelChange(list.id, activity.id, title)
                          }
                          placeholder="e.g. Acme Ltd."
                          className={`h-6 w-full rounded-sm border-0 border-l-4 px-2 py-1 text-xs font-medium text-mm-text placeholder:text-mm-muted caret-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${TASK_LABEL_STYLES[labelColor]}`}
                          style={customLabelStyle}
                        />
                      </Field>

                        <ActivityDateStatusSettings
                          activity={activity}
                          showStartDate={showStartDate}
                          onShowStartDateChange={(show) =>
                            setShowStartDateByActivity((current) => ({
                              ...current,
                              [activity.id]: show,
                            }))
                          }
                          onStartDateChange={(date) =>
                            onActivityStartDateChange(list.id, activity.id, date)
                          }
                          onDeadlineDateChange={(date) =>
                            onActivityDeadlineDateChange(list.id, activity.id, date)
                          }
                          onDeadlineTimeChange={(time) =>
                            onActivityDeadlineTimeChange(list.id, activity.id, time)
                          }
                          onCompletionChange={(completed) =>
                            onActivityCompletionChange(list.id, activity.id, completed)
                          }
                        />
                        </section>
                        <section className="relative flex min-h-0 flex-col gap-3 rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm">
                          <fieldset className="shrink-0 space-y-2">
                            <legend className="text-sm font-medium text-mm-text">Label colour</legend>
                            <select
                              value={customLabelColor ? 'custom' : labelColor}
                              aria-label="Label colour"
                              onChange={(event) => {
                                if (isTaskColor(event.currentTarget.value)) {
                                  onActivityLabelColorChange(
                                    list.id,
                                    activity.id,
                                    event.currentTarget.value,
                                  );
                                }
                              }}
                              className="h-10 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                            >
                              {customLabelColor && <option value="custom">Custom colour selected</option>}
                              {TASK_COLOR_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                aria-label="Choose a custom label colour"
                                aria-pressed={Boolean(customLabelColor)}
                                onClick={(event) => {
                                  const picker = event.currentTarget.nextElementSibling;
                                  if (picker instanceof HTMLInputElement) picker.click();
                                }}
                                className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm text-mm-text transition-none hover:bg-mm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${customLabelColor ? 'border-mm-accent bg-mm-bg font-medium' : 'border-mm-border bg-white'}`}
                              >
                                <span
                                  className="size-3 rounded-full border border-mm-border"
                                  style={{ backgroundColor: customLabelColor ?? '#ffffff' }}
                                  aria-hidden="true"
                                />
                                Custom colour
                                {customLabelColor && <Check size={15} aria-hidden="true" />}
                              </Button>
                              <input
                                type="color"
                                aria-label="Custom label colour"
                                value={customLabelColor ?? '#3b82f6'}
                                onChange={(event) =>
                                  onActivityCustomLabelColorChange(
                                    list.id,
                                    activity.id,
                                    event.currentTarget.value,
                                  )
                                }
                                tabIndex={-1}
                                className="sr-only"
                              />
                            </div>
                          </fieldset>
                          <h3 className="text-sm font-semibold text-mm-text">Description</h3>
                          <Field className="flex min-h-0 flex-1 flex-col gap-1.5">
                            <FieldLabel className="sr-only">Description</FieldLabel>
                            <Suspense
                              fallback={
                                <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-mm-border bg-white px-3 py-2 text-sm text-mm-muted">
                                  Loading description tools…
                                </div>
                              }
                            >
                              <ActivityDescriptionEditor
                                value={activity.descriptionHtml}
                                legacyText={activity.description}
                                disabled={!canManageThisActivity}
                                onValueChange={(descriptionHtml) =>
                                  onActivityDescriptionChange(list.id, activity.id, descriptionHtml)
                                }
                              />
                            </Suspense>
                          </Field>
                        </section>
                        <div className="space-y-4">
                          <ActivityAssignmentsSettings
                            listId={list.id}
                            activity={activity}
                            users={assignableUsers}
                            isLoading={isLoadingAssignableUsers}
                            isError={isAssignableUsersError}
                            canManage={canManageThisActivity}
                            onAssignmentChange={onActivityAssigneeChange}
                          />
                          <ActivityPermissionsSettings
                            listId={list.id}
                            activity={activity}
                            activityIndex={activityIndex}
                            taskPermissions={list.permissions ?? []}
                            taskOwnerId={list.ownerId}
                            users={assignableUsers}
                            isLoading={isLoadingAssignableUsers}
                            isError={isAssignableUsersError}
                            canManage={canManageActivityPermissions}
                            onPermissionChange={onActivityPermissionChange}
                          />
                        </div>
                      </div>
                      </fieldset>
                      {canManageThisActivity && (
                        <div className="border-t border-mm-border pt-4">
                          <AlertDialog>
                            <AlertDialogTrigger className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600">
                              <Trash2 size={15} aria-hidden="true" />
                              Delete activity
                            </AlertDialogTrigger>
                            <AlertDialogBackdrop />
                            <AlertDialogContent className="max-w-md rounded-xl border border-mm-border bg-mm-surface p-6 shadow-xl">
                              <div className="space-y-2">
                                <AlertDialogTitle className="text-lg font-semibold text-mm-text">
                                  Delete this activity?
                                </AlertDialogTitle>
                                <AlertDialogDescription className="text-sm text-mm-muted">
                                  “{activity.title || `Activity ${activityIndex + 1}`}” will be removed from the shared task board.
                                </AlertDialogDescription>
                              </div>
                              <div className="mt-6 flex justify-end gap-2">
                                <AlertDialogClose className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent">
                                  Keep activity
                                </AlertDialogClose>
                                <AlertDialogClose
                                  value="confirm"
                                  data-agent-confirm={`Deletes activity ${activityIndex + 1} from task ${index + 1}`}
                                  onClick={() => onRemoveActivity(list.id, activity.id)}
                                  className="rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                                >
                                  Delete activity
                                </AlertDialogClose>
                              </div>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>
                  {activity.completed && (
                    <span className="absolute bottom-1 right-3 text-xs font-semibold leading-4 text-emerald-600">
                      Finished
                    </span>
                  )}
                </TaskActivityTransferItem>
              );
            })
          ) : (
            <li className="rounded-lg border border-dashed border-mm-border px-3 py-5 text-center text-xs text-mm-muted">
              No activities yet
            </li>
          )}
        </TaskActivityTransferList>

        <div className="pt-2">
          {isAddingActivity && canCreateActivities ? (
            <form onSubmit={submitActivity} className="space-y-2 rounded-lg border border-mm-border bg-white p-3">
            <Field className="gap-1">
              <FieldLabel className="text-xs font-medium text-mm-muted">
                Activity title
              </FieldLabel>
              <Input
                autoFocus
                value={activityTitle}
                onValueChange={setActivityTitle}
                placeholder="e.g. Send a follow-up email"
                className="h-9 rounded-md border border-mm-border bg-white px-2 text-sm text-mm-text placeholder:text-mm-muted caret-mm-text"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                onClick={() => {
                  setActivityTitle('');
                  setIsAddingActivity(false);
                }}
                className="rounded-md px-3 py-2 text-sm text-mm-muted hover:bg-mm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!activityTitle.trim()}
                className="rounded-md bg-mm-accent px-3 py-2 text-sm font-semibold text-white hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                Add activity
              </Button>
            </div>
            </form>
          ) : canCreateActivities ? (
            <Button
              type="button"
              onClick={() => setIsAddingActivity(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-mm-accent px-3 py-2.5 text-sm font-medium text-white transition-colors hover:border-neutral-500 hover:bg-neutral-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
            >
              <Plus size={16} aria-hidden="true" />
              Add activity
            </Button>
          ) : (
            <p className="rounded-md border border-dashed border-mm-border px-3 py-3 text-center text-xs text-mm-muted">
              You don’t have permission to add activities to this task.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function TaskListsBoard({
  userId,
  focusTaskRequest,
}: {
  userId: string;
  focusTaskRequest?: { taskId: string; requestId: number } | null;
}) {
  const { can, user } = useAuth();
  const canManageActivityPermissions = user?.role === 'SUPER_ADMIN';
  const canManageTaskGroups = user?.role === 'SUPER_ADMIN';
  const canCreateTaskLists = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const queryClient = useQueryClient();
  const boardQuery = useQuery({
    queryKey: ['task-board', 'shared'],
    queryFn: () => getTaskBoard<CustomTaskList>(),
    enabled: can('tasks:read'),
    refetchInterval: 15000,
  });
  const {
    data: assignableUsers = [],
    isLoading: isLoadingAssignableUsers,
    isError: isAssignableUsersError,
  } = useQuery({
    queryKey: ['task-board', 'activity-assignees', user?.id],
    queryFn: getTaskActivityAssignees,
    enabled: can('tasks:read'),
  });
  const storageKey = `mind-melt-crm:task-lists:${userId}`;
  const [lists, setLists] = useState<CustomTaskList[]>([]);
  const [groups, setGroups] = useState<TaskGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [boardLoaded, setBoardLoaded] = useState(false);
  const [boardSaveError, setBoardSaveError] = useState('');
  const boardReadyRef = useRef(false);
  const boardRevisionRef = useRef<number | null>(null);
  const lastSavedListsRef = useRef('');
  const lastSavedGroupsRef = useRef('');
  const latestListsRef = useRef(lists);
  const latestGroupsRef = useRef(groups);
  const saveTimerRef = useRef<number | null>(null);
  const saveBusyRef = useRef(false);
  const saveQueuedRef = useRef(false);
  const saveBlockedRef = useRef(false);
  const saveLatestBoardRef = useRef<() => Promise<void>>(async () => {});
  latestListsRef.current = lists;
  latestGroupsRef.current = groups;
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const taskBoardScrollRef = useRef<HTMLDivElement>(null);
  const [hasMoreTasksToLeft, setHasMoreTasksToLeft] = useState(false);
  const [hasMoreTasksToRight, setHasMoreTasksToRight] = useState(false);
  const handledTaskFocusRequestRef = useRef<number | null>(null);
  const scrolledTaskFocusRequestRef = useRef<number | null>(null);

  useEffect(() => {
    const remoteBoard = boardQuery.data;
    if (!remoteBoard) return;

    const remoteLists = remoteBoard.lists;
    const remoteGroups = remoteBoard.groups ?? [];
    const remoteSignature = JSON.stringify(remoteLists);
    const remoteGroupsSignature = JSON.stringify(remoteGroups);

    if (!boardReadyRef.current) {
      boardRevisionRef.current = remoteBoard.revision;
      const remoteIds = new Set(remoteLists.map((list) => list.id));
      const legacyLists = (canCreateTaskLists ? readTaskLists(storageKey) : [])
        .filter((list) => !remoteIds.has(list.id))
        .map((list) => ({
          ...list,
          access: {
            canCreateActivities: true,
            canManageTask: true,
          },
          activities: list.activities.map((activity) => ({
            ...activity,
            access: { canManageActivity: true },
          })),
        }));
      const initialLists = [...remoteLists, ...legacyLists];
      boardReadyRef.current = true;
      lastSavedListsRef.current = remoteSignature;
      lastSavedGroupsRef.current = remoteGroupsSignature;
      setBoardLoaded(true);
      setLists(initialLists);
      setGroups(remoteGroups);
      return;
    }

    if (
      JSON.stringify(latestListsRef.current) === lastSavedListsRef.current &&
      JSON.stringify(latestGroupsRef.current) === lastSavedGroupsRef.current &&
      (remoteBoard.revision !== boardRevisionRef.current ||
        remoteSignature !== lastSavedListsRef.current ||
        remoteGroupsSignature !== lastSavedGroupsRef.current)
    ) {
      boardRevisionRef.current = remoteBoard.revision;
      lastSavedListsRef.current = remoteSignature;
      lastSavedGroupsRef.current = remoteGroupsSignature;
      setLists(remoteLists);
      setGroups(remoteGroups);
      setSelectedGroupId((selected) =>
        selected &&
        selected !== UNGROUPED_TASK_GROUP &&
        !remoteGroups.some((group) => group.id === selected)
          ? null
          : selected,
      );
    }
  }, [boardQuery.data, canCreateTaskLists, storageKey]);

  saveLatestBoardRef.current = async () => {
    if (!boardReadyRef.current || saveBlockedRef.current) return;
    if (saveBusyRef.current) {
      saveQueuedRef.current = true;
      return;
    }

    const snapshot = latestListsRef.current;
    const groupSnapshot = latestGroupsRef.current;
    const snapshotSignature = JSON.stringify(snapshot);
    const groupSnapshotSignature = JSON.stringify(groupSnapshot);
    if (
      snapshotSignature === lastSavedListsRef.current &&
      groupSnapshotSignature === lastSavedGroupsRef.current
    ) return;

    saveBusyRef.current = true;
    saveQueuedRef.current = false;
    try {
      const updated = await replaceTaskBoard(
        snapshot,
        boardRevisionRef.current ?? 0,
        groupSnapshot,
      );
      boardRevisionRef.current = updated.revision;
      lastSavedListsRef.current = JSON.stringify(updated.lists);
      lastSavedGroupsRef.current = JSON.stringify(updated.groups ?? []);
      queryClient.setQueryData(['task-board', 'shared'], updated);
      window.localStorage.removeItem(storageKey);
      setBoardSaveError('');
      if (
        JSON.stringify(latestListsRef.current) === snapshotSignature &&
        JSON.stringify(latestGroupsRef.current) === groupSnapshotSignature
      ) {
        setLists(updated.lists);
        setGroups(updated.groups ?? []);
      } else {
        saveQueuedRef.current = true;
      }
    } catch (error) {
      saveBlockedRef.current = true;
      const message = error instanceof Error ? error.message : 'Could not save the shared task board.';
      setBoardSaveError(message);
    } finally {
      saveBusyRef.current = false;
      if (saveQueuedRef.current && !saveBlockedRef.current) {
        saveTimerRef.current = window.setTimeout(
          () => void saveLatestBoardRef.current(),
          250,
        );
      }
    }
  };

  useEffect(() => {
    if (!boardLoaded || saveBlockedRef.current) return;
    if (
      JSON.stringify(lists) === lastSavedListsRef.current &&
      JSON.stringify(groups) === lastSavedGroupsRef.current
    ) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(
      () => void saveLatestBoardRef.current(),
      450,
    );
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [boardLoaded, groups, lists, storageKey]);

  function updateTaskScrollIndicator() {
    const board = taskBoardScrollRef.current;
    if (!board) return;
    setHasMoreTasksToLeft(board.scrollLeft > 1);
    setHasMoreTasksToRight(board.scrollLeft + board.clientWidth < board.scrollWidth - 1);
  }

  useEffect(() => {
    const board = taskBoardScrollRef.current;
    if (!board) return;

    updateTaskScrollIndicator();
    const observer = new ResizeObserver(updateTaskScrollIndicator);
    observer.observe(board);
    return () => observer.disconnect();
  }, [
    lists.length,
    selectedGroupId,
    JSON.stringify(lists.map((list) => [list.id, list.groupId])),
  ]);

  useEffect(() => {
    if (!boardLoaded || !focusTaskRequest) return;
    if (handledTaskFocusRequestRef.current === focusTaskRequest.requestId) return;
    const task = lists.find((list) => list.id === focusTaskRequest.taskId);
    if (!task) return;
    handledTaskFocusRequestRef.current = focusTaskRequest.requestId;
    const destinationGroupId =
      task.groupId && groups.some((group) => group.id === task.groupId)
        ? task.groupId
        : UNGROUPED_TASK_GROUP;
    setSelectedGroupId((selected) =>
      selected === destinationGroupId ? selected : destinationGroupId,
    );
  }, [boardLoaded, focusTaskRequest?.requestId, lists.length]);

  useEffect(() => {
    if (!boardLoaded || !focusTaskRequest) return;
    if (
      handledTaskFocusRequestRef.current !== focusTaskRequest.requestId ||
      scrolledTaskFocusRequestRef.current === focusTaskRequest.requestId
    ) return;
    const task = latestListsRef.current.find((list) => list.id === focusTaskRequest.taskId);
    if (!task) return;
    const destinationGroupId =
      task.groupId && latestGroupsRef.current.some((group) => group.id === task.groupId)
        ? task.groupId
        : UNGROUPED_TASK_GROUP;
    if (selectedGroupId !== destinationGroupId) return;

    const board = taskBoardScrollRef.current;
    const taskPanel = board &&
      [...board.querySelectorAll<HTMLElement>('[data-task-list-id]')].find(
        (element) => element.dataset.taskListId === task.id,
      );
    if (!taskPanel) return;

    const frameId = window.requestAnimationFrame(() => {
      taskPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      scrolledTaskFocusRequestRef.current = focusTaskRequest.requestId;
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [boardLoaded, focusTaskRequest?.requestId, lists.length, selectedGroupId]);

  useEffect(() => {
    const now = new Date();
    const millisecondsIntoMinute = now.getSeconds() * 1000 + now.getMilliseconds();
    const timeoutId = window.setTimeout(
      () => setCurrentDate(new Date()),
      60_000 - millisecondsIntoMinute,
    );

    return () => window.clearTimeout(timeoutId);
  }, [currentDate]);

  async function reloadSharedBoard() {
    try {
      const latest = await getTaskBoard<CustomTaskList>();
      boardRevisionRef.current = latest.revision;
      lastSavedListsRef.current = JSON.stringify(latest.lists);
      lastSavedGroupsRef.current = JSON.stringify(latest.groups ?? []);
      saveBlockedRef.current = false;
      setBoardSaveError('');
      setLists(latest.lists);
      setGroups(latest.groups ?? []);
      setSelectedGroupId(null);
      queryClient.setQueryData(['task-board', 'shared'], latest);
    } catch (error) {
      setBoardSaveError(
        error instanceof Error ? error.message : 'Could not reload the shared task board.',
      );
    }
  }

  async function retrySharedBoardSave() {
    saveBlockedRef.current = false;
    saveQueuedRef.current = false;
    setBoardSaveError('');
    await saveLatestBoardRef.current();
  }

  function addList() {
    if (!canCreateTaskLists) return;
    const groupId =
      selectedGroupId && selectedGroupId !== UNGROUPED_TASK_GROUP
        ? selectedGroupId
        : undefined;
    setLists((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        title: 'New task',
        activities: [],
        color: 'stone',
        groupId,
        access: {
          canCreateActivities: true,
          canManageTask: true,
        },
      },
    ]);
  }

  function createTaskGroup(name: string) {
    if (!canManageTaskGroups) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const group = { id: crypto.randomUUID(), name: trimmedName };
    setGroups((current) => [...current, group]);
    setSelectedGroupId(group.id);
    setGroupNameDraft('');
    setIsAddingGroup(false);
  }

  function renameTaskGroup(groupId: string, name: string) {
    if (!canManageTaskGroups) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;
    setGroups((current) =>
      current.map((group) => (group.id === groupId ? { ...group, name: trimmedName } : group)),
    );
    setEditingGroupId(null);
    setEditingGroupName('');
  }

  function deleteTaskGroup(groupId: string) {
    if (!canManageTaskGroups) return;
    setGroups((current) => current.filter((group) => group.id !== groupId));
    setLists((current) =>
      current.map((list) =>
        list.groupId === groupId ? { ...list, groupId: null } : list,
      ),
    );
    if (selectedGroupId === groupId) setSelectedGroupId(null);
    if (editingGroupId === groupId) setEditingGroupId(null);
  }

  function hasListRight(
    listId: string,
    permission: keyof Pick<TaskListAccess, 'canCreateActivities' | 'canManageTask'>,
  ) {
    if (user?.role === 'SUPER_ADMIN') return true;
    return lists.find((list) => list.id === listId)?.access?.[permission] ?? false;
  }

  function hasActivityRight(listId: string, activityId: string) {
    if (user?.role === 'SUPER_ADMIN') return true;
    return (
      lists
        .find((list) => list.id === listId)
        ?.activities.find((activity) => activity.id === activityId)
        ?.access?.canManageActivity ?? false
    );
  }

  function updateListTitle(listId: string, title: string) {
    if (!hasListRight(listId, 'canManageTask')) return;
    setLists((current) =>
      current.map((list) => (list.id === listId ? { ...list, title } : list)),
    );
  }

  function addActivity(listId: string, title: string) {
    if (!hasListRight(listId, 'canCreateActivities')) return;
    setLists((current) =>
      current.map((list) =>
        list.id === listId
          ? {
              ...list,
              activities: [
                ...list.activities,
                { id: crypto.randomUUID(), title, access: { canManageActivity: true } },
              ],
            }
          : list,
      ),
    );
  }

  function removeActivity(listId: string, activityId: string) {
    if (!hasActivityRight(listId, activityId)) return;
    setLists((current) =>
      current.map((list) =>
        list.id === listId
          ? { ...list, activities: list.activities.filter((activity) => activity.id !== activityId) }
          : list,
      ),
    );
  }

  function updateActivity(
    listId: string,
    activityId: string,
    update: (activity: TaskActivity) => TaskActivity,
  ) {
    if (!hasActivityRight(listId, activityId)) return;
    setLists((current) =>
      current.map((list) =>
        list.id === listId
          ? {
              ...list,
              activities: list.activities.map((activity) =>
                activity.id === activityId ? update(activity) : activity,
              ),
            }
          : list,
      ),
    );
  }

  function updateActivityAssignee(
    listId: string,
    activityId: string,
    userId: string,
    assigned: boolean,
  ) {
    updateActivity(listId, activityId, (activity) => {
      const currentAssigneeIds = activity.assigneeIds ??
        (activity.assigneeId ? [activity.assigneeId] : []);
      const nextAssigneeIds = assigned
        ? [...new Set([...currentAssigneeIds, userId])]
        : currentAssigneeIds.filter((id) => id !== userId);
      return { ...activity, assigneeId: undefined, assigneeIds: nextAssigneeIds };
    });
  }

  function updateActivityTitle(listId: string, activityId: string, title: string) {
    updateActivity(listId, activityId, (activity) => ({ ...activity, title }));
  }

  function updateActivityDescription(
    listId: string,
    activityId: string,
    descriptionHtml: string,
  ) {
    updateActivity(listId, activityId, (activity) => ({
      ...activity,
      description: undefined,
      descriptionHtml: descriptionHtml || undefined,
    }));
  }

  function updateActivityPriority(listId: string, activityId: string, priority: boolean) {
    updateActivity(listId, activityId, (activity) => ({ ...activity, priority }));
  }

  function updateActivityCompletion(listId: string, activityId: string, completed: boolean) {
    updateActivity(listId, activityId, (activity) => ({ ...activity, completed }));
  }

  function updateActivityLabel(listId: string, activityId: string, title: string) {
    updateActivity(listId, activityId, (activity) => ({
      ...activity,
      label: {
        title,
        color: isTaskColor(activity.label?.color) ? activity.label.color : 'blue',
        customColor: isHexColor(activity.label?.customColor)
          ? activity.label.customColor
          : undefined,
      },
    }));
  }

  function updateActivityStartDate(listId: string, activityId: string, date: string) {
    updateActivity(listId, activityId, (activity) => {
      if (date && activity.deadlineDate && date > activity.deadlineDate) return activity;
      return { ...activity, startDate: date || undefined };
    });
  }

  function updateActivityDeadlineDate(listId: string, activityId: string, date: string) {
    updateActivity(listId, activityId, (activity) => {
      if (date && activity.startDate && activity.startDate > date) return activity;
      return {
        ...activity,
        deadlineDate: date || undefined,
        deadlineTime: date ? activity.deadlineTime : undefined,
      };
    });
  }

  function updateActivityDeadlineTime(listId: string, activityId: string, time: string) {
    updateActivity(listId, activityId, (activity) => ({
      ...activity,
      deadlineTime: time || undefined,
    }));
  }

  function updateActivityLabelColor(listId: string, activityId: string, color: TaskColor) {
    updateActivity(listId, activityId, (activity) => ({
      ...activity,
      label: { title: activity.label?.title ?? '', color },
    }));
  }

  function updateActivityCustomLabelColor(
    listId: string,
    activityId: string,
    customColor: string,
  ) {
    if (!isHexColor(customColor)) return;
    updateActivity(listId, activityId, (activity) => ({
      ...activity,
      label: {
        title: activity.label?.title ?? '',
        color: isTaskColor(activity.label?.color) ? activity.label.color : 'blue',
        customColor,
      },
    }));
  }

  function updateListColor(listId: string, color: TaskColor) {
    if (!hasListRight(listId, 'canManageTask')) return;
    setLists((current) =>
      current.map((list) =>
        list.id === listId ? { ...list, color, customColor: undefined } : list,
      ),
    );
  }

  function updateListCustomColor(listId: string, customColor: string) {
    if (!hasListRight(listId, 'canManageTask') || !isHexColor(customColor)) return;
    setLists((current) =>
      current.map((list) => (list.id === listId ? { ...list, customColor } : list)),
    );
  }

  function updateListGroup(listId: string, groupId: string | null) {
    if (!hasListRight(listId, 'canManageTask')) return;
    if (groupId && !groups.some((group) => group.id === groupId)) return;
    setLists((current) =>
      current.map((list) => (list.id === listId ? { ...list, groupId } : list)),
    );
  }

  function duplicateList(listId: string) {
    if (!hasListRight(listId, 'canManageTask')) return;
    setLists((current) => {
      const index = current.findIndex((list) => list.id === listId);
      if (index < 0) return current;

      const source = current[index];
      const duplicate: CustomTaskList = {
        id: crypto.randomUUID(),
        copySourceId: source.id,
        title: `${source.title.trim() || 'Untitled task'} (copy)`,
        activities: source.activities.map(({
          id: sourceActivityId,
          access: _access,
          permissions: _permissions,
          ...activity
        }) => ({
          ...activity,
          id: crypto.randomUUID(),
          copySourceActivityId: sourceActivityId,
          access: { canManageActivity: true },
        })),
        color: source.color,
        customColor: source.customColor,
        groupId: source.groupId,
        access: {
          canCreateActivities: user?.role !== 'USER',
          canManageTask: true,
        },
      };

      return [...current.slice(0, index + 1), duplicate, ...current.slice(index + 1)];
    });
  }

  function deleteList(listId: string) {
    if (!hasListRight(listId, 'canManageTask')) return;
    setLists((current) => current.filter((list) => list.id !== listId));
  }

  function updateActivityPermission(
    listId: string,
    activityIdToUpdate: string,
    userIdToUpdate: string,
    allowed: boolean,
  ) {
    if (!canManageActivityPermissions) return;
    setLists((current) =>
      current.map((list) => {
        if (list.id !== listId) return list;
        const taskOverride = list.permissions?.find(
          (permission) => permission.userId === userIdToUpdate,
        );
        const isTaskPermissionHolder = taskOverride
          ? taskOverride.canManageTask
          : list.ownerId === userIdToUpdate &&
            assignableUsers.some(
              (candidate) => candidate.id === userIdToUpdate && candidate.role === 'ADMIN',
            );
        return {
          ...list,
          activities: list.activities.map((activity) => {
            if (activity.id !== activityIdToUpdate) return activity;
            const permissions = activity.permissions ?? [];
            const nextPermissions = permissions.filter((entry) => entry.userId !== userIdToUpdate);
            if (isTaskPermissionHolder && !allowed) {
              nextPermissions.push({ userId: userIdToUpdate, canManageActivity: false });
            } else if (!isTaskPermissionHolder && allowed) {
              nextPermissions.push({ userId: userIdToUpdate, canManageActivity: true });
            }
            return { ...activity, permissions: nextPermissions };
          }),
        };
      }),
    );
  }

  function updateTaskPermission(
    listId: string,
    userIdToUpdate: string,
    allowed: boolean,
  ) {
    if (!canManageActivityPermissions) return;
    setLists((current) =>
      current.map((list) => {
        if (list.id !== listId) return list;
        const permissions = (list.permissions ?? []).filter(
          (entry) => entry.userId !== userIdToUpdate,
        );
        if (allowed) permissions.push({ userId: userIdToUpdate, canManageTask: true });
        else if (
          list.ownerId === userIdToUpdate &&
          assignableUsers.some(
            (candidate) => candidate.id === userIdToUpdate && candidate.role === 'ADMIN',
          )
        ) {
          permissions.push({ userId: userIdToUpdate, canManageTask: false });
        }
        return {
          ...list,
          permissions,
          activities: list.activities.map((activity) => ({
            ...activity,
            permissions: activity.permissions?.filter(
              (entry) => entry.userId !== userIdToUpdate || !entry.canManageActivity,
            ),
          })),
        };
      }),
    );
  }

  function filterTaskLists(sourceLists: CustomTaskList[]) {
    if (selectedGroupId === null) return sourceLists;
    if (selectedGroupId === UNGROUPED_TASK_GROUP) {
      return sourceLists.filter((list) => !list.groupId);
    }
    return sourceLists.filter((list) => list.groupId === selectedGroupId);
  }

  function updateActivityOrders(orderByList: Record<string, string[]>) {
    setLists((current) => {
      const visibleCurrent = filterTaskLists(current);
      const visibleListIds = new Set(visibleCurrent.map((list) => list.id));
      const sourceByActivity = new Map<string, { listId: string; activity: TaskActivity }>();
      visibleCurrent.forEach((list) =>
        list.activities.forEach((activity) =>
          sourceByActivity.set(activity.id, { listId: list.id, activity }),
        ),
      );
      const destinationByActivity = new Map<string, string>();
      for (const destination of visibleCurrent) {
        const nextIds = orderByList[destination.id] ?? destination.activities.map((item) => item.id);
        for (const activityId of nextIds) {
          if (!sourceByActivity.has(activityId) || destinationByActivity.has(activityId)) return current;
          destinationByActivity.set(activityId, destination.id);
        }
      }
      if (destinationByActivity.size !== sourceByActivity.size) return current;

      if (user?.role !== 'SUPER_ADMIN') {
        for (const [activityId, source] of sourceByActivity) {
          const destinationId = destinationByActivity.get(activityId);
          if (destinationId !== source.listId) {
            const destination = visibleCurrent.find((list) => list.id === destinationId);
            if (
              !source.activity.access?.canManageActivity ||
              !destination?.access?.canManageTask
            ) {
              return current;
            }
          }
        }
        for (const list of visibleCurrent) {
          const unchangedRestrictedOrder = (activityIds: string[]) =>
            activityIds.filter((activityId) => {
              const source = sourceByActivity.get(activityId);
              return source?.listId === list.id && !source.activity.access?.canManageActivity;
            });
          const currentRestrictedOrder = unchangedRestrictedOrder(
            list.activities.map((activity) => activity.id),
          );
          const nextRestrictedOrder = unchangedRestrictedOrder(
            orderByList[list.id] ?? list.activities.map((activity) => activity.id),
          );
          if (JSON.stringify(currentRestrictedOrder) !== JSON.stringify(nextRestrictedOrder)) {
            return current;
          }
        }
      }

      const activitiesById = new Map(
        visibleCurrent.flatMap((list) =>
          list.activities.map((activity) => [activity.id, activity] as const),
        ),
      );

      return current.map((list) => ({
        ...list,
        ...(visibleListIds.has(list.id)
          ? {
              activities: (orderByList[list.id] ?? []).flatMap((activityId) => {
                const activity = activitiesById.get(activityId);
                return activity ? [activity] : [];
              }),
            }
          : {}),
      }));
    });
  }

  const activityById = new Map(
    lists.flatMap((list) => list.activities.map((activity) => [activity.id, activity] as const)),
  );
  const visibleLists = filterTaskLists(lists);
  const manageableTaskIds = new Set(
    visibleLists.filter((list) => list.access?.canManageTask).map((list) => list.id),
  );
  const ungroupedTaskCount = lists.filter((list) => !list.groupId).length;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {boardLoaded && !boardSaveError && (
            <p className="text-xs text-mm-muted" role="status" aria-live="polite">
              {JSON.stringify(lists) === lastSavedListsRef.current &&
              JSON.stringify(groups) === lastSavedGroupsRef.current
                ? 'All changes saved'
                : 'Saving shared board…'}
            </p>
          )}
        </div>
        {canCreateTaskLists && (
          <Button
            type="button"
            onClick={addList}
            disabled={!boardLoaded || Boolean(boardSaveError)}
            className="inline-flex items-center gap-2 rounded-lg bg-mm-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          >
            <Plus size={17} strokeWidth={2.5} aria-hidden="true" />
            Add task
          </Button>
        )}
      </div>

      {boardLoaded && !boardSaveError && (
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto rounded-xl border border-mm-border bg-mm-surface p-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-mm-muted">
            <Folder size={15} aria-hidden="true" /> Groups
          </span>
          <button
            type="button"
            aria-pressed={selectedGroupId === null}
            onClick={() => setSelectedGroupId(null)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${selectedGroupId === null ? 'bg-mm-accent text-white' : 'text-mm-text hover:bg-mm-bg'}`}
          >
            All tasks <span className="text-xs opacity-75">{lists.length}</span>
          </button>
          <button
            type="button"
            aria-pressed={selectedGroupId === UNGROUPED_TASK_GROUP}
            onClick={() => setSelectedGroupId(UNGROUPED_TASK_GROUP)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${selectedGroupId === UNGROUPED_TASK_GROUP ? 'bg-mm-accent text-white' : 'text-mm-text hover:bg-mm-bg'}`}
          >
            Ungrouped <span className="text-xs opacity-75">{ungroupedTaskCount}</span>
          </button>
          {groups.map((group) => {
            const taskCount = lists.filter((list) => list.groupId === group.id).length;
            const isSelected = selectedGroupId === group.id;
            return (
              <div
                key={group.id}
                className={`flex shrink-0 items-center gap-1 rounded-md border ${isSelected ? 'border-mm-accent bg-mm-accent text-white' : 'border-mm-border bg-white text-mm-text'}`}
              >
                {editingGroupId === group.id ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      renameTaskGroup(group.id, editingGroupName);
                    }}
                    className="flex items-center gap-1 p-1"
                  >
                    <Input
                      autoFocus
                      aria-label="Group name"
                      value={editingGroupName}
                      onValueChange={setEditingGroupName}
                      className="h-8 w-40 rounded border border-mm-border bg-white px-2 text-sm text-mm-text"
                    />
                    <button
                      type="submit"
                      aria-label="Save group name"
                      disabled={!editingGroupName.trim()}
                      className={`inline-flex size-8 items-center justify-center rounded disabled:opacity-50 ${isSelected ? 'text-white hover:bg-white/10' : 'text-mm-text hover:bg-mm-bg'}`}
                    >
                      <Check size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel group rename"
                      onClick={() => setEditingGroupId(null)}
                      className={`inline-flex size-8 items-center justify-center rounded ${isSelected ? 'text-white hover:bg-white/10' : 'text-mm-text hover:bg-mm-bg'}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedGroupId(group.id)}
                      className="inline-flex items-center gap-2 rounded-l-md px-3 py-2 text-sm font-medium"
                    >
                      <Folder size={15} aria-hidden="true" />
                      {group.name}
                      <span className="text-xs opacity-75">{taskCount}</span>
                    </button>
                    {canManageTaskGroups && (
                      <>
                        <button
                          type="button"
                          aria-label={`Rename ${group.name}`}
                          title={`Rename ${group.name}`}
                          onClick={() => {
                            setEditingGroupId(group.id);
                            setEditingGroupName(group.name);
                          }}
                          className="inline-flex size-8 items-center justify-center rounded text-current opacity-70 hover:bg-black/5 hover:opacity-100"
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        <AlertDialog>
                          <AlertDialogTrigger
                            aria-label={`Delete ${group.name}`}
                            title={`Delete ${group.name}`}
                            className="mr-1 inline-flex size-8 items-center justify-center rounded text-white opacity-70 hover:bg-red-50 hover:text-red-700 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </AlertDialogTrigger>
                          <AlertDialogBackdrop />
                          <AlertDialogContent className="max-w-md rounded-xl border border-mm-border bg-mm-surface p-6 shadow-xl">
                            <AlertDialogTitle className="text-lg font-semibold text-mm-text">
                              Delete this group?
                            </AlertDialogTitle>
                            <AlertDialogDescription className="mt-2 text-sm text-mm-muted">
                              Tasks in “{group.name}” will remain on the board as ungrouped tasks.
                            </AlertDialogDescription>
                            <div className="mt-6 flex justify-end gap-2">
                              <AlertDialogClose className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text">
                                Keep group
                              </AlertDialogClose>
                              <AlertDialogClose
                                value="confirm"
                                onClick={() => deleteTaskGroup(group.id)}
                                className="rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800"
                              >
                                Delete group
                              </AlertDialogClose>
                            </div>
                          </AlertDialogContent>
                        </AlertDialog>
                      </>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {canManageTaskGroups && (
            isAddingGroup ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  createTaskGroup(groupNameDraft);
                }}
                className="flex shrink-0 items-center gap-1 rounded-md border border-dashed border-mm-accent bg-white p-1"
              >
                <Input
                  autoFocus
                  aria-label="New group name"
                  value={groupNameDraft}
                  onValueChange={setGroupNameDraft}
                  placeholder="Group name"
                  className="h-8 w-40 rounded border border-mm-border bg-white px-2 text-sm text-mm-text"
                />
                <button
                  type="submit"
                  aria-label="Create group"
                  disabled={!groupNameDraft.trim()}
                  className="inline-flex size-8 items-center justify-center rounded text-mm-text hover:bg-mm-bg disabled:opacity-50"
                >
                  <Check size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel group creation"
                  onClick={() => {
                    setIsAddingGroup(false);
                    setGroupNameDraft('');
                  }}
                  className="inline-flex size-8 items-center justify-center rounded text-mm-text hover:bg-mm-bg"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </form>
            ) : (
              <Button
                type="button"
                onClick={() => setIsAddingGroup(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-dashed border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-colors hover:bg-mm-bg"
              >
                <Plus size={15} aria-hidden="true" /> Add group
              </Button>
            )
          )}
        </div>
      )}

      {!boardLoaded && boardQuery.isError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <span>Could not load the shared task board. {boardQuery.error instanceof Error ? boardQuery.error.message : ''}</span>
          <Button
            type="button"
            onClick={() => void boardQuery.refetch()}
            className="rounded-md border border-red-300 bg-white px-3 py-2 font-medium text-red-900 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          >
            Retry
          </Button>
        </div>
      ) : !boardLoaded ? (
        <p className="rounded-lg border border-mm-border bg-mm-surface px-4 py-3 text-sm text-mm-muted" role="status">
          Loading the shared task board…
        </p>
      ) : boardSaveError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span>Changes could not be saved: {boardSaveError}</span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void retrySharedBoardSave()}
              className="rounded-md border border-amber-500 bg-amber-100 px-3 py-2 font-medium text-amber-950 transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800"
            >
              Retry save
            </Button>
            <Button
              type="button"
              onClick={() => void reloadSharedBoard()}
              className="rounded-md border border-amber-400 bg-white px-3 py-2 font-medium text-amber-950 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800"
            >
              Reload board
            </Button>
          </div>
        </div>
      ) : lists.length === 0 ? (
        <div className="rounded-xl border border-dashed border-mm-border bg-mm-surface px-6 py-12 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-mm-bg text-mm-muted">
            <Plus size={20} aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-mm-text">
            {canCreateTaskLists ? 'Start your first task list' : 'No task lists yet'}
          </h3>
          <p className="mt-1 text-sm text-mm-muted">
            {canCreateTaskLists
              ? 'Give it a title and add the activities that move it forward.'
              : 'Ask an admin to create a task list for the team.'}
          </p>
        </div>
      ) : visibleLists.length === 0 ? (
        <div className="rounded-xl border border-dashed border-mm-border bg-mm-surface px-6 py-12 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-mm-bg text-mm-muted">
            <Folder size={20} aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-mm-text">
            No tasks in this group yet
          </h3>
          <p className="mt-1 text-sm text-mm-muted">
            Add a task while this group is selected, or choose another group above.
          </p>
        </div>
      ) : (
        <>
        <p id="task-list-reorder-help" className="sr-only">
          Drag a task by its colored bar to reorder it. Or focus the bar, press Space to pick it up,
          use the left and right arrow keys to move it, then press Space to drop or Escape to cancel.
        </p>
        <p id="task-activity-transfer-help" className="sr-only">
          Drag an activity by its grip to reorder it or move it to another task. Or focus the grip,
          press Space to pick it up, use Up and Down to reorder within a task or Left and Right to
          move between tasks, then press Space to drop or Escape to cancel.
        </p>
        <TaskActivityTransferRoot
          value={Object.fromEntries(
            visibleLists.map((list) => [list.id, list.activities.map((activity) => activity.id)]),
          )}
          labels={Object.fromEntries(
            visibleLists.flatMap((list) =>
              list.activities.map((activity) => [activity.id, activity.title]),
            ),
          )}
          listLabels={Object.fromEntries(
            visibleLists.map((list, index) => [list.id, list.title || `Task ${index + 1}`]),
          )}
          disabledKeys={visibleLists
            .flatMap((list) =>
              list.activities
                .filter((activity) => !activity.access?.canManageActivity && user?.role !== 'SUPER_ADMIN')
                .map((activity) => activity.id),
            )}
          canCreateInLists={visibleLists
            .filter(
              (list) =>
                user?.role === 'SUPER_ADMIN' || list.access?.canManageTask,
            )
            .map((list) => list.id)}
          onValueChange={updateActivityOrders}
          className="contents"
        >
          {({ lists: activityOrders }) => (
            <div className="flex min-h-[calc(100svh_-_24rem)] items-stretch gap-2">
              <div className="flex w-8 shrink-0 items-center justify-center">
                <button
                  type="button"
                  disabled={!hasMoreTasksToLeft}
                  aria-hidden={!hasMoreTasksToLeft}
                  aria-label="Scroll left to see earlier tasks"
                  title="More tasks to the left"
                  onClick={() =>
                    taskBoardScrollRef.current?.scrollBy({
                      left: -taskBoardScrollRef.current.clientWidth * 0.8,
                      behavior: 'smooth',
                    })
                  }
                  className={`inline-flex size-8 items-center justify-center rounded-full border border-neutral-700 bg-mm-accent text-white shadow-lg transition-all duration-200 ease-out hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${hasMoreTasksToLeft ? 'scale-100 opacity-100' : 'pointer-events-none scale-90 opacity-0'}`}
                >
                  <ChevronLeft size={19} aria-hidden="true" />
                </button>
              </div>
              <div
                ref={taskBoardScrollRef}
                onScroll={updateTaskScrollIndicator}
                className="task-board-horizontal-scroll min-h-[calc(100svh_-_24rem)] min-w-0 flex-1 overflow-x-auto"
              >
        <TaskListReorderRoot
          value={visibleLists.map((list) => list.id)}
          labels={Object.fromEntries(
            visibleLists.map((list) => [list.id, list.title || 'Untitled task']),
          )}
          onValueChange={(order) => {
            const manageableOrder =
              user?.role === 'SUPER_ADMIN'
                ? order
                : order.filter((id) => manageableTaskIds.has(id));
            let manageableIndex = 0;
            const scopedOrder =
              user?.role === 'SUPER_ADMIN'
                ? order
                : visibleLists.map((list) =>
                    manageableTaskIds.has(list.id)
                      ? manageableOrder[manageableIndex++]
                      : list.id,
                  );
            const visibleListIds = new Set(visibleLists.map((list) => list.id));
            setLists((current) => {
              const byId = new Map(current.map((list) => [list.id, list]));
              let visibleIndex = 0;
              return current.map((list) => {
                if (!visibleListIds.has(list.id)) return list;
                const nextList = byId.get(scopedOrder[visibleIndex++]);
                return nextList ?? list;
              });
            });
          }}
          className="m-0 flex min-h-[calc(100svh_-_24rem)] list-none items-stretch gap-4 p-0 pb-3"
        >
          {({ order }) =>
            order.map((listId, index) => {
              const list = visibleLists.find((item) => item.id === listId);
              if (!list) return null;
              const activities = (activityOrders[list.id] ?? []).flatMap((activityId) => {
                const activity = activityById.get(activityId);
                return activity ? [activity] : [];
              });

              return (
                <TaskListReorderItem
                  key={list.id}
                  value={list.id}
                  canReorder={
                    user?.role === 'SUPER_ADMIN' ||
                    (manageableTaskIds.size > 1 && (list.access?.canManageTask ?? false))
                  }
                  className="task-list-reorder-item"
                >
                  <div className="task-list-reorder-position h-full w-full">
                    <TaskListCard
                      list={list}
                      activities={activities}
                      groups={groups}
                      index={index}
                      currentDate={currentDate}
                      onTitleChange={updateListTitle}
                      onAddActivity={addActivity}
                      onRemoveActivity={removeActivity}
                      onActivityTitleChange={updateActivityTitle}
                      onActivityDescriptionChange={updateActivityDescription}
                      onActivityPriorityChange={updateActivityPriority}
                      onActivityCompletionChange={updateActivityCompletion}
                      onActivityLabelChange={updateActivityLabel}
                      onActivityStartDateChange={updateActivityStartDate}
                      onActivityDeadlineDateChange={updateActivityDeadlineDate}
                      onActivityDeadlineTimeChange={updateActivityDeadlineTime}
                      onActivityLabelColorChange={updateActivityLabelColor}
                      onActivityCustomLabelColorChange={updateActivityCustomLabelColor}
                      onActivityPermissionChange={updateActivityPermission}
                      onActivityAssigneeChange={updateActivityAssignee}
                      onTaskPermissionChange={updateTaskPermission}
                      onColorChange={updateListColor}
                      onCustomColorChange={updateListCustomColor}
                      onGroupChange={updateListGroup}
                      onDuplicate={duplicateList}
                      onDelete={deleteList}
                      assignableUsers={assignableUsers}
                      canManageActivityPermissions={canManageActivityPermissions}
                      canManageTaskPermissions={canManageActivityPermissions}
                      canCreateActivities={list.access?.canCreateActivities ?? false}
                      canManageTask={list.access?.canManageTask ?? false}
                      canReorderTask={
                        user?.role === 'SUPER_ADMIN' ||
                        (manageableTaskIds.size > 1 && (list.access?.canManageTask ?? false))
                      }
                      isLoadingAssignableUsers={isLoadingAssignableUsers}
                      isAssignableUsersError={isAssignableUsersError}
                    />
                  </div>
                </TaskListReorderItem>
              );
            })
          }
        </TaskListReorderRoot>
              </div>
              <div className="flex w-8 shrink-0 items-center justify-center">
                <button
                  type="button"
                  disabled={!hasMoreTasksToRight}
                  aria-hidden={!hasMoreTasksToRight}
                  aria-label="Scroll right to see more tasks"
                  title="More tasks to the right"
                  onClick={() =>
                    taskBoardScrollRef.current?.scrollBy({
                      left: taskBoardScrollRef.current.clientWidth * 0.8,
                      behavior: 'smooth',
                    })
                  }
                  className={`inline-flex size-8 items-center justify-center rounded-full border border-neutral-700 bg-mm-accent text-white shadow-lg transition-all duration-200 ease-out hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${hasMoreTasksToRight ? 'scale-100 opacity-100' : 'pointer-events-none scale-90 opacity-0'}`}
                >
                  <ChevronRight size={19} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </TaskActivityTransferRoot>
        </>
      )}
    </section>
  );
}
