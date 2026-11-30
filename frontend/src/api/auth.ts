import { api } from './client';

export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'USER';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  permissions: string[];
  createdAt?: string;
  updatedAt?: string;
};

export function can(user: AuthUser | null | undefined, permission: string) {
  return user?.permissions.includes(permission) ?? false;
}

export function login(email: string, password: string) {
  return api<{ accessToken: string; user: AuthUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    skipAuthRedirect: true,
  });
}

export function getMe() {
  return api<AuthUser>('/auth/me');
}
