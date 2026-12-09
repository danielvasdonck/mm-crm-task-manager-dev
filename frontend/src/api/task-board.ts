import { api } from './client';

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

export type TaskBoardResponse<T> = {
  revision: number;
  lists: T[];
};

export function getTaskBoard<T>() {
  return api<TaskBoardResponse<T>>('/task-board');
}

export function replaceTaskBoard<T>(lists: T[], revision: number) {
  return api<TaskBoardResponse<T>>('/task-board', {
    method: 'PUT',
    body: JSON.stringify({ lists, revision }),
  });
}
