import { api } from './client';
import type { UserRole } from './auth';

export type TaskActivityPermission = {
  userId: string;
  canManageActivity: boolean;
};

export type TaskListPermission = {
  userId: string;
  canManageTask: boolean;
};

export type TaskListAccess = {
  canCreateActivities: boolean;
  canManageTask: boolean;
};

export type TaskGroup = {
  id: string;
  name: string;
};

export type TaskActivityAssignee = {
  id: string;
  name: string;
  role: UserRole;
};

export type TaskBoardResponse<T> = {
  revision: number;
  lists: T[];
  groups?: TaskGroup[];
};

export function getTaskBoard<T>() {
  return api<TaskBoardResponse<T>>('/task-board');
}

export function getTaskActivityAssignees() {
  return api<TaskActivityAssignee[]>('/task-board/assignable-users');
}

export function replaceTaskBoard<T>(lists: T[], revision: number, groups: TaskGroup[]) {
  return api<TaskBoardResponse<T>>('/task-board', {
    method: 'PUT',
    body: JSON.stringify({ lists, groups, revision }),
  });
}
