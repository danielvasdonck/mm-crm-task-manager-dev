import { UserRole } from '@prisma/client';

export function canAssignTaskTo(
  actorRole: UserRole,
  assigneeRole: UserRole,
): boolean {
  if (actorRole === UserRole.SUPER_ADMIN) return true;
  if (actorRole === UserRole.ADMIN) {
    return assigneeRole === UserRole.USER || assigneeRole === UserRole.ADMIN;
  }
  return false;
}