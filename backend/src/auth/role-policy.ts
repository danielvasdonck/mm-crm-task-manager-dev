import { UserRole } from '@prisma/client';

export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (actorRole === UserRole.SUPER_ADMIN) return true;
  if (actorRole === UserRole.ADMIN) return targetRole === UserRole.USER;
  return false;
}

export function canManageUser(
  actorRole: UserRole,
  targetRole: UserRole,
): boolean {
  if (actorRole === UserRole.SUPER_ADMIN) return true;
  if (actorRole === UserRole.ADMIN) return targetRole === UserRole.USER;
  return false;
}
