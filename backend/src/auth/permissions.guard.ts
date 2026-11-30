import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasAnyPermission, Permission, UserRole } from './permissions';
import { PERMISSIONS_KEY } from './require-permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required?.length) return true;

    const { user } = context.switchToHttp().getRequest<{
      user?: { role: UserRole };
    }>();

    if (!user?.role) {
      throw new ForbiddenException('Missing user role');
    }

    if (!hasAnyPermission(user.role, required)) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
