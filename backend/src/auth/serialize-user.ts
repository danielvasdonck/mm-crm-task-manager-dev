import type { User } from '@prisma/client';
import { ROLE_PERMISSIONS, UserRole } from './permissions';

export function serializeUser(user: User) {
  const role = user.role as UserRole;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    permissions: ROLE_PERMISSIONS[role] ?? [],
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function serializePublicUser(user: User) {
  const { permissions, ...rest } = serializeUser(user);
  return rest;
}
