import { api } from './client';
import type {
  AssignedTask,
  AssignedTaskStatus,
  CreateAssignedTaskInput,
} from '../types/assigned-task';
import type { AuthUser } from './auth';

export function getMyTasks(status?: AssignedTaskStatus) {
  const qs = status ? `?status=${status}` : '';
  return api<AssignedTask[]>(`/tasks/me${qs}`);
}

export function getTeamTasks(status?: AssignedTaskStatus) {
  const qs = status ? `?status=${status}` : '';
  return api<AssignedTask[]>(`/tasks/team${qs}`);
}

export function getLeadTasks(leadId: string) {
  return api<AssignedTask[]>(`/leads/${leadId}/tasks`);
}

export function getClientTasks(clientId: string) {
  return api<AssignedTask[]>(`/clients/${clientId}/tasks`);
}

export function createTask(data: CreateAssignedTaskInput) {
  return api<AssignedTask>('/tasks', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export type UpdateAssignedTaskInput = {
  status?: AssignedTaskStatus;
  description?: string;
  title?: string;
  priority?: import('../types/assigned-task').AssignedTaskPriority;
};

export function updateTask(id: string, data: UpdateAssignedTaskInput) {
  return api<AssignedTask>(`/tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function completeTask(id: string) {
  return api<AssignedTask>(`/tasks/${id}/complete`, {
    method: 'PATCH',
  });
}

export function cancelTask(id: string) {
  return api<AssignedTask>(`/tasks/${id}`, {
    method: 'DELETE',
  });
}

export function getAssignableUsers() {
  return api<Omit<AuthUser, 'permissions'>[]>('/users/assignable');
}

export type LeadWorkload = {
  id: string;
  companyName: string;
  pipelineStage: string;
  status: string;
  updatedAt: string;
  members: { user: { id: string; name: string; role: string } }[];
  assignedTasks: {
    id: string;
    title: string;
    assignee: { id: string; name: string };
  }[];
};

export function getTeamWorkload() {
  return api<LeadWorkload[]>('/tasks/workload');
}
