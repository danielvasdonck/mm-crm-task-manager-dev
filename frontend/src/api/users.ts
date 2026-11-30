import { api } from './client';
import type { AuthUser, UserRole } from './auth';

export type CreateUserInput = {
  email: string;
  name: string;
  password: string;
  role: UserRole;
};

export type UpdateUserInput = {
  name?: string;
  email?: string;
  isActive?: boolean;
};

export function getUsers() {
  return api<Omit<AuthUser, 'permissions'>[]>('/users');
}

export function createUser(data: CreateUserInput) {
  return api<Omit<AuthUser, 'permissions'>>('/users', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateUser(id: string, data: UpdateUserInput) {
  return api<Omit<AuthUser, 'permissions'>>(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function updateUserRole(id: string, role: UserRole) {
  return api<Omit<AuthUser, 'permissions'>>(`/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export function deleteUser(id: string) {
  return api<{ deleted: boolean }>(`/users/${id}`, {
    method: 'DELETE',
  });
}
