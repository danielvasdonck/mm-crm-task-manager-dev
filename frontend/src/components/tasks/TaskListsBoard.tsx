import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Copy, GripVertical, Info, Plus, Settings2, Trash2, X } from 'lucide-react';
import { getAssignableUsers } from '../../api/assigned-tasks';
import type { AuthUser } from '../../api/auth';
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

type TaskActivity = {
  id: string;
  title: string;
  description?: string;
  descriptionHtml?: string;
  assigneeIds?: string[];
  /** Legacy single assignment, migrated to assigneeIds when loading saved boards. */
  assigneeId?: string;
  label?: TaskActivityLabel;
  startDate?: string;
  deadlineDate?: string;
  deadlineTime?: string;
  priority?: boolean;
  completed?: boolean;
};

type CustomTaskList = {
  id: string;
  title: string;
  activities: TaskActivity[];
  color?: TaskColor;
};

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
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  className: string;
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
      className={className}
    />
  );
}

function TaskListCard({
  list,
  activities,
  index,
  currentDate,
  onTitleChange,
  onAddActivity,
  onRemoveActivity,
  onActivityTitleChange,
  onActivityDescriptionChange,
  onActivityAssigneeChange,
  onActivityPriorityChange,
  onActivityCompletionChange,
  onActivityLabelChange,
  onActivityStartDateChange,
  onActivityDeadlineDateChange,
  onActivityDeadlineTimeChange,
  onActivityLabelColorChange,
  onActivityCustomLabelColorChange,
  onColorChange,
  onDuplicate,
  onDelete,
  assignableUsers,
  canAssignUsers,
  isLoadingAssignableUsers,
  isAssignableUsersError,
}: {
  list: CustomTaskList;
  activities: TaskActivity[];
  index: number;
  currentDate: Date;
  onTitleChange: (id: string, title: string) => void;
  onAddActivity: (listId: string, title: string) => void;
  onRemoveActivity: (listId: string, activityId: string) => void;
  onActivityTitleChange: (listId: string, activityId: string, title: string) => void;
  onActivityDescriptionChange: (listId: string, activityId: string, descriptionHtml: string) => void;
  onActivityAssigneeChange: (listId: string, activityId: string, assigneeIds: string[]) => void;
  onActivityPriorityChange: (listId: string, activityId: string, priority: boolean) => void;
  onActivityCompletionChange: (listId: string, activityId: string, completed: boolean) => void;
  onActivityLabelChange: (listId: string, activityId: string, title: string) => void;
  onActivityStartDateChange: (listId: string, activityId: string, date: string) => void;
  onActivityDeadlineDateChange: (listId: string, activityId: string, date: string) => void;
  onActivityDeadlineTimeChange: (listId: string, activityId: string, time: string) => void;
  onActivityLabelColorChange: (listId: string, activityId: string, color: TaskColor) => void;
  onActivityCustomLabelColorChange: (listId: string, activityId: string, color: string) => void;
  onColorChange: (listId: string, color: TaskColor) => void;
  onDuplicate: (listId: string) => void;
  onDelete: (listId: string) => void;
  assignableUsers: Omit<AuthUser, 'permissions'>[];
  canAssignUsers: boolean;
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

  function submitActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = activityTitle.trim();
    if (!title) return;
    onAddActivity(list.id, title);
    setActivityTitle('');
    setIsAddingActivity(false);
  }

  return (
    <article
      ref={taskPanelRef}
      className="h-full w-full overflow-hidden rounded-xl border border-mm-border bg-mm-surface shadow-sm"
    >
      <TaskListReorderHandle
        value={list.id}
        aria-label={`Reorder ${list.title || `task ${index + 1}`}`}
        aria-describedby="task-list-reorder-help"
        title="Drag to reorder"
        className={`relative z-10 block h-3 w-full cursor-grab touch-none select-none rounded-t-xl ${TASK_BAR_FILL_COLORS[taskColor]} transition-[height] duration-200 ease-in-out hover:h-4 focus-visible:h-4 data-[grabbed]:h-4 data-[grabbed]:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent`}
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
            className="block min-h-9 w-full resize-none overflow-hidden break-words border-0 bg-transparent px-2 py-1.5 font-semibold leading-5 text-mm-text placeholder:text-mm-muted caret-mm-text shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          />
        </Field>

        <Dialog>
          <DialogTrigger
            aria-label={`Open settings for task ${index + 1}`}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-mm-accent text-white transition-colors hover:bg-neutral-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
          >
            <Settings2 size={17} aria-hidden="true" />
          </DialogTrigger>
          <DialogBackdrop />
          <DialogContent className={`max-w-md space-y-5 rounded-xl border border-mm-border border-t-[6px] ${TASK_BAR_COLORS[taskColor]} bg-mm-surface p-6 shadow-xl`}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <DialogTitle className="text-lg font-semibold text-mm-text">Task settings</DialogTitle>
                <DialogDescription className="text-sm text-mm-muted">
                  Update this task, choose its bar color, or make a copy.
                </DialogDescription>
              </div>
              <DialogClose
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-mm-border bg-white px-3 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              >
                Back
              </DialogClose>
            </div>

            <Field className="gap-1.5">
              <FieldLabel className="text-sm font-medium text-mm-text">Task title</FieldLabel>
              <AutoGrowingTextarea
                value={list.title}
                onValueChange={(title) => onTitleChange(list.id, title)}
                placeholder="Task title"
                className="block min-h-10 w-full resize-none overflow-hidden break-words rounded-md border border-mm-border bg-white px-3 py-2 text-sm leading-5 text-mm-text placeholder:text-mm-muted caret-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
              />
            </Field>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-mm-text">Task bar color</legend>
              <div className="grid grid-cols-3 gap-2">
                {TASK_COLOR_OPTIONS.map((option) => {
                  const selected = taskColor === option.value;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      aria-label={`${option.label} task bar color`}
                      aria-pressed={selected}
                      onClick={() => onColorChange(list.id, option.value)}
                      className={`inline-flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-sm text-mm-text transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${selected ? 'border-mm-accent bg-mm-bg font-medium' : 'border-mm-border bg-white hover:bg-mm-bg'}`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className={`size-3 rounded-full ${option.className}`} aria-hidden="true" />
                        {option.label}
                      </span>
                      {selected && <Check size={15} aria-hidden="true" />}
                    </Button>
                  );
                })}
              </div>
            </fieldset>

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
                      “{list.title || `Task ${index + 1}`}” and its activities will be removed from this browser.
                    </AlertDialogDescription>
                  </div>
                  <div className="mt-6 flex justify-end gap-2">
                    <AlertDialogClose className="rounded-md border border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent">
                      Keep task
                    </AlertDialogClose>
                    <AlertDialogClose
                      value="confirm"
                      data-agent-confirm={`Deletes task ${index + 1} and all its activities from this browser`}
                      onClick={() => onDelete(list.id)}
                      className="rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                    >
                      Delete task
                    </AlertDialogClose>
                  </div>
                </AlertDialogContent>
              </AlertDialog>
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
              const activityAssigneeIds =
                activity.assigneeIds ?? (activity.assigneeId ? [activity.assigneeId] : []);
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
                    <DialogContent className="max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-6xl space-y-5 overflow-y-auto rounded-xl border border-mm-border bg-mm-surface p-5 shadow-xl">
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

                      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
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

                      <fieldset className="space-y-2">
                        <legend className="text-sm font-medium text-mm-text">Label color</legend>
                        <div className="grid grid-cols-3 gap-2">
                          {TASK_COLOR_OPTIONS.map((option) => {
                            const selected = !customLabelColor && labelColor === option.value;
                            return (
                              <Button
                                key={option.value}
                                type="button"
                                aria-label={`${option.label} label color`}
                                aria-pressed={selected}
                                onClick={() =>
                                  onActivityLabelColorChange(list.id, activity.id, option.value)
                                }
                                className={`inline-flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-sm text-mm-text transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${selected ? 'border-mm-accent bg-mm-bg font-medium' : 'border-mm-border bg-white hover:bg-mm-bg'}`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    className={`size-3 rounded-full ${option.className}`}
                                    aria-hidden="true"
                                  />
                                  {option.label}
                                </span>
                                {selected && <Check size={15} aria-hidden="true" />}
                              </Button>
                            );
                          })}
                        </div>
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

                        </section>
                        <section className="space-y-4 rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm">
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
                                onValueChange={(date) =>
                                  onActivityStartDateChange(list.id, activity.id, date)
                                }
                                className="h-10 min-w-0 flex-1 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text [color-scheme:light]"
                              />
                              <Button
                                type="button"
                                onClick={() => {
                                  if (activity.startDate) {
                                    onActivityStartDateChange(list.id, activity.id, '');
                                  }
                                  setShowStartDateByActivity((current) => ({
                                    ...current,
                                    [activity.id]: false,
                                  }));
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
                            onClick={() =>
                              setShowStartDateByActivity((current) => ({
                                ...current,
                                [activity.id]: true,
                              }))
                            }
                            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-mm-border bg-white px-3 py-2 text-sm font-medium text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text active:bg-white active:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                          >
                            <Plus size={15} aria-hidden="true" />
                            Add start date
                          </Button>
                        )}
                        <Field className="gap-1.5">
                          <FieldLabel className="text-sm font-medium text-mm-text">
                            Deadline
                          </FieldLabel>
                          <div className="flex items-center gap-2">
                            <Input
                              type="date"
                              value={activity.deadlineDate ?? ''}
                              min={activity.startDate || undefined}
                              onValueChange={(date) =>
                                onActivityDeadlineDateChange(list.id, activity.id, date)
                              }
                              className="h-10 min-w-0 flex-1 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text [color-scheme:light]"
                            />
                            {activity.deadlineDate && (
                              <Button
                                type="button"
                                onClick={() =>
                                  onActivityDeadlineDateChange(list.id, activity.id, '')
                                }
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
                              Deadline time{' '}
                              <span className="font-normal text-mm-muted">(optional)</span>
                            </FieldLabel>
                            <div className="flex items-center gap-2">
                              <Input
                                type="time"
                                step={60}
                                value={activity.deadlineTime ?? ''}
                                onValueChange={(time) =>
                                  onActivityDeadlineTimeChange(list.id, activity.id, time)
                                }
                                className="h-10 min-w-0 flex-1 rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text [color-scheme:light]"
                              />
                              {activity.deadlineTime && (
                                <Button
                                  type="button"
                                  onClick={() =>
                                    onActivityDeadlineTimeChange(list.id, activity.id, '')
                                  }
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

                      <section className="space-y-2 rounded-lg border border-mm-border bg-white p-3">
                        <h4 className="text-sm font-medium text-mm-text">Assignment</h4>
                        {canAssignUsers ? (
                          <>
                            <div className="flex flex-wrap gap-2">
                              {activityAssigneeIds.map((assigneeId) => {
                                const user = assignableUsers.find((candidate) => candidate.id === assigneeId);
                                const displayName = user?.name ?? 'Unavailable CRM user';

                                return (
                                  <span
                                    key={assigneeId}
                                    className="inline-flex items-center gap-1 rounded-full border border-mm-border bg-mm-bg py-1 pl-2.5 pr-1 text-xs text-mm-text"
                                  >
                                    {displayName}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onActivityAssigneeChange(
                                          list.id,
                                          activity.id,
                                          activityAssigneeIds.filter((id) => id !== assigneeId),
                                        )
                                      }
                                      aria-label={`Remove ${displayName} from this activity`}
                                      className="inline-flex size-5 items-center justify-center rounded-full text-mm-muted hover:bg-white hover:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
                                    >
                                      <X size={13} aria-hidden="true" />
                                    </button>
                                  </span>
                                );
                              })}
                              {activityAssigneeIds.length === 0 && (
                                <p className="text-xs text-mm-muted">No people tagged yet.</p>
                              )}
                            </div>
                            <Field className="gap-1.5">
                              <FieldLabel className="text-sm text-mm-muted">
                                Tag a CRM user
                              </FieldLabel>
                              <select
                                value=""
                                aria-label="Tag a CRM user to this activity"
                                onChange={(event) => {
                                  const assigneeId = event.currentTarget.value;
                                  if (!assigneeId || activityAssigneeIds.includes(assigneeId)) return;
                                  onActivityAssigneeChange(list.id, activity.id, [
                                    ...activityAssigneeIds,
                                    assigneeId,
                                  ]);
                                }}
                                disabled={isLoadingAssignableUsers || isAssignableUsersError}
                                className="h-10 w-full rounded-md border border-mm-border bg-white px-3 text-sm text-mm-text disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <option value="">Choose a person to tag…</option>
                                {assignableUsers
                                  .filter((user) => !activityAssigneeIds.includes(user.id))
                                  .map((user) => (
                                    <option key={user.id} value={user.id}>
                                      {user.name} ({user.role.replace('_', ' ')})
                                    </option>
                                  ))}
                              </select>
                            </Field>
                            {isLoadingAssignableUsers && (
                              <p className="text-xs text-mm-muted">Loading CRM users…</p>
                            )}
                            {isAssignableUsersError && (
                              <p className="text-xs text-red-700">
                                Could not load CRM users for assignment.
                              </p>
                            )}
                            {!isLoadingAssignableUsers &&
                              !isAssignableUsersError &&
                              assignableUsers.length === 0 && (
                                <p className="text-xs text-mm-muted">
                                  No CRM users are available to assign.
                                </p>
                              )}
                          </>
                        ) : (
                          <p className="text-xs text-mm-muted">
                            Your account does not have permission to assign users.
                          </p>
                        )}
                      </section>

                      <Button
                        type="button"
                        aria-pressed={activity.completed ?? false}
                        onClick={() =>
                          onActivityCompletionChange(
                            list.id,
                            activity.id,
                            !activity.completed,
                          )
                        }
                        className={`inline-flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent ${activity.completed ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100' : 'border-mm-border bg-white text-mm-text hover:bg-mm-bg'}`}
                      >
                        <Check size={15} aria-hidden="true" />
                        {activity.completed ? 'Mark as unfinished' : 'Mark as finished'}
                      </Button>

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
                                “{activity.title || `Activity ${activityIndex + 1}`}” will be removed from this browser.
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
                        </section>
                        <section className="relative min-h-[24rem] rounded-xl border border-mm-border bg-mm-bg p-4 shadow-sm lg:min-h-0">
                          <h3 className="text-sm font-semibold text-mm-text">Description</h3>
                          <Field className="absolute inset-x-4 bottom-4 top-[3.25rem] flex min-h-0 flex-col gap-1.5">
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
                                onValueChange={(descriptionHtml) =>
                                  onActivityDescriptionChange(list.id, activity.id, descriptionHtml)
                                }
                              />
                            </Suspense>
                          </Field>
                        </section>
                      </div>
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
          {isAddingActivity ? (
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
          ) : (
            <Button
              type="button"
              onClick={() => setIsAddingActivity(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-mm-accent px-3 py-2.5 text-sm font-medium text-white transition-colors hover:border-neutral-500 hover:bg-neutral-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
            >
              <Plus size={16} aria-hidden="true" />
              Add activity
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function TaskListsBoard({ userId }: { userId: string }) {
  const { can } = useAuth();
  const canAssignUsers = can('tasks:assign');
  const {
    data: assignableUsers = [],
    isLoading: isLoadingAssignableUsers,
    isError: isAssignableUsersError,
  } = useQuery({
    queryKey: ['users', 'assignable'],
    queryFn: getAssignableUsers,
    enabled: canAssignUsers,
  });
  const storageKey = `mind-melt-crm:task-lists:${userId}`;
  const [lists, setLists] = useState<CustomTaskList[]>(() => readTaskLists(storageKey));
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const taskBoardScrollRef = useRef<HTMLDivElement>(null);
  const [hasMoreTasksToLeft, setHasMoreTasksToLeft] = useState(false);
  const [hasMoreTasksToRight, setHasMoreTasksToRight] = useState(false);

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
  }, [lists.length]);

  useEffect(() => {
    const now = new Date();
    const millisecondsIntoMinute = now.getSeconds() * 1000 + now.getMilliseconds();
    const timeoutId = window.setTimeout(
      () => setCurrentDate(new Date()),
      60_000 - millisecondsIntoMinute,
    );

    return () => window.clearTimeout(timeoutId);
  }, [currentDate]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(lists));
    } catch {
      // Keep the board usable for this session if browser storage is unavailable.
    }
  }, [lists, storageKey]);

  function addList() {
    setLists((current) => [
      ...current,
      { id: crypto.randomUUID(), title: 'New task', activities: [], color: 'stone' },
    ]);
  }

  function updateListTitle(listId: string, title: string) {
    setLists((current) =>
      current.map((list) => (list.id === listId ? { ...list, title } : list)),
    );
  }

  function addActivity(listId: string, title: string) {
    setLists((current) =>
      current.map((list) =>
        list.id === listId
          ? { ...list, activities: [...list.activities, { id: crypto.randomUUID(), title }] }
          : list,
      ),
    );
  }

  function removeActivity(listId: string, activityId: string) {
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

  function updateActivityAssignees(listId: string, activityId: string, assigneeIds: string[]) {
    const uniqueAssigneeIds = Array.from(new Set(assigneeIds));
    updateActivity(listId, activityId, (activity) => ({
      ...activity,
      assigneeId: undefined,
      assigneeIds: uniqueAssigneeIds.length > 0 ? uniqueAssigneeIds : undefined,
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
    setLists((current) =>
      current.map((list) => (list.id === listId ? { ...list, color } : list)),
    );
  }

  function duplicateList(listId: string) {
    setLists((current) => {
      const index = current.findIndex((list) => list.id === listId);
      if (index < 0) return current;

      const source = current[index];
      const duplicate: CustomTaskList = {
        ...source,
        id: crypto.randomUUID(),
        title: `${source.title.trim() || 'Untitled task'} (copy)`,
        activities: source.activities.map((activity) => ({
          ...activity,
          id: crypto.randomUUID(),
        })),
      };

      return [...current.slice(0, index + 1), duplicate, ...current.slice(index + 1)];
    });
  }

  function deleteList(listId: string) {
    setLists((current) => current.filter((list) => list.id !== listId));
  }

  function updateActivityOrders(orderByList: Record<string, string[]>) {
    setLists((current) => {
      const activitiesById = new Map(
        current.flatMap((list) => list.activities.map((activity) => [activity.id, activity] as const)),
      );

      return current.map((list) => ({
        ...list,
        activities: (orderByList[list.id] ?? []).flatMap((activityId) => {
          const activity = activitiesById.get(activityId);
          return activity ? [activity] : [];
        }),
      }));
    });
  }

  const activityById = new Map(
    lists.flatMap((list) => list.activities.map((activity) => [activity.id, activity] as const)),
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-mm-text">My task lists</h2>
          <p className="mt-1 text-sm text-mm-muted">
            Create a task, then group its activities inside. Lists are saved in this browser for your account.
          </p>
        </div>
        <Button
          type="button"
          onClick={addList}
          className="inline-flex items-center gap-2 rounded-lg bg-mm-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent"
        >
          <Plus size={17} strokeWidth={2.5} aria-hidden="true" />
          Add task
        </Button>
      </div>

      {lists.length === 0 ? (
        <div className="rounded-xl border border-dashed border-mm-border bg-mm-surface px-6 py-12 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-mm-bg text-mm-muted">
            <Plus size={20} aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-mm-text">Start your first task list</h3>
          <p className="mt-1 text-sm text-mm-muted">
            Give it a title and add the activities that move it forward.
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
            lists.map((list) => [list.id, list.activities.map((activity) => activity.id)]),
          )}
          labels={Object.fromEntries(
            lists.flatMap((list) => list.activities.map((activity) => [activity.id, activity.title])),
          )}
          listLabels={Object.fromEntries(
            lists.map((list, index) => [list.id, list.title || `Task ${index + 1}`]),
          )}
          onValueChange={updateActivityOrders}
          className="contents"
        >
          {({ lists: activityOrders }) => (
            <div className="flex min-h-[65vh] items-stretch gap-2">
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
                className="task-board-horizontal-scroll min-h-[65vh] min-w-0 flex-1 overflow-x-auto"
              >
        <TaskListReorderRoot
          value={lists.map((list) => list.id)}
          labels={Object.fromEntries(
            lists.map((list) => [list.id, list.title || 'Untitled task']),
          )}
          onValueChange={(order) => {
            setLists((current) => {
              const byId = new Map(current.map((list) => [list.id, list]));
              return order.flatMap((id) => {
                const list = byId.get(id);
                return list ? [list] : [];
              });
            });
          }}
          className="m-0 flex min-h-[65vh] list-none items-stretch gap-4 p-0 pb-3"
        >
          {({ order }) =>
            order.map((listId, index) => {
              const list = lists.find((item) => item.id === listId);
              if (!list) return null;
              const activities = (activityOrders[list.id] ?? []).flatMap((activityId) => {
                const activity = activityById.get(activityId);
                return activity ? [activity] : [];
              });

              return (
                <TaskListReorderItem
                  key={list.id}
                  value={list.id}
                  className="task-list-reorder-item"
                >
                  <div className="task-list-reorder-position h-full w-full">
                    <TaskListCard
                      list={list}
                      activities={activities}
                      index={index}
                      currentDate={currentDate}
                      onTitleChange={updateListTitle}
                      onAddActivity={addActivity}
                      onRemoveActivity={removeActivity}
                      onActivityTitleChange={updateActivityTitle}
                      onActivityDescriptionChange={updateActivityDescription}
                      onActivityAssigneeChange={updateActivityAssignees}
                      onActivityPriorityChange={updateActivityPriority}
                      onActivityCompletionChange={updateActivityCompletion}
                      onActivityLabelChange={updateActivityLabel}
                      onActivityStartDateChange={updateActivityStartDate}
                      onActivityDeadlineDateChange={updateActivityDeadlineDate}
                      onActivityDeadlineTimeChange={updateActivityDeadlineTime}
                      onActivityLabelColorChange={updateActivityLabelColor}
                      onActivityCustomLabelColorChange={updateActivityCustomLabelColor}
                      onColorChange={updateListColor}
                      onDuplicate={duplicateList}
                      onDelete={deleteList}
                      assignableUsers={assignableUsers}
                      canAssignUsers={canAssignUsers}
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
