import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReplaceTaskBoardDto } from './dto/replace-task-board.dto';

type LegacyTaskListPermission = {
  userId: string;
  canCreateActivities: boolean;
  canEditActivities: boolean;
  canDeleteActivities: boolean;
};

type ActivityPermission = {
  userId: string;
  canManageActivity: boolean;
};

type TaskPermission = {
  userId: string;
  canManageTask: boolean;
};

type Activity = Record<string, unknown> & {
  id: string;
  title: string;
  copySourceActivityId?: string;
  permissions?: ActivityPermission[];
  access?: { canManageActivity: boolean };
};

type StoredList = {
  id: string;
  title: string;
  color: string;
  customColor?: string;
  permissions?: TaskPermission[];
  activities: Activity[];
  createdById: string;
};

type IncomingList = {
  id: string;
  title: string;
  color: string;
  customColor?: string;
  permissions?: TaskPermission[];
  copySourceId?: string;
  activities: Activity[];
};

const BOARD_ID = 'shared';
const EDITABLE_ROLES = [UserRole.ADMIN, UserRole.USER];

@Injectable()
export class TaskBoardService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureBoard() {
    return this.prisma.customTaskBoard.upsert({
      where: { id: BOARD_ID },
      create: {
        id: BOARD_ID,
        lists: [] as Prisma.InputJsonValue,
        revision: 0,
      },
      update: {},
    });
  }

  private readStoredLists(value: Prisma.JsonValue): StoredList[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
      const item = entry as Record<string, unknown>;
      if (
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        !Array.isArray(item.activities)
      ) {
        return [];
      }
      const activities = item.activities.filter(
        (activity): activity is Activity =>
          !!activity &&
          typeof activity === 'object' &&
          !Array.isArray(activity) &&
          typeof (activity as Record<string, unknown>).id === 'string' &&
          typeof (activity as Record<string, unknown>).title === 'string',
      );
      const permissions = Array.isArray(item.permissions)
        ? item.permissions.flatMap((entry): TaskPermission[] => {
            if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
            const permission = entry as Record<string, unknown>;
            return typeof permission.userId === 'string' && permission.canManageTask === true
              ? [{ userId: permission.userId, canManageTask: true }]
              : [];
          })
        : undefined;
      const customColor = typeof item.customColor === 'string' && /^#[0-9a-f]{6}$/i.test(item.customColor)
        ? item.customColor
        : undefined;
      return [
        {
          id: item.id,
          title: item.title,
          color: typeof item.color === 'string' ? item.color : 'stone',
          customColor,
          permissions,
          activities: activities.map((activity) => this.stripActivityAccess(activity)),
          createdById: typeof item.createdById === 'string' ? item.createdById : '',
        },
      ];
    });
  }

  private parseIncomingLists(value: unknown): IncomingList[] {
    if (!Array.isArray(value)) {
      throw new BadRequestException('Task board lists must be an array');
    }

    const listIds = new Set<string>();
    const activityIds = new Set<string>();
    return value.map((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new BadRequestException('Each task list must be an object');
      }
      const list = entry as Record<string, unknown>;
      if (
        typeof list.id !== 'string' ||
        !list.id.trim() ||
        typeof list.title !== 'string' ||
        !Array.isArray(list.activities)
      ) {
        throw new BadRequestException('Each task list needs an id, title, and activities');
      }
      if (listIds.has(list.id)) {
        throw new BadRequestException('Task list ids must be unique');
      }
      listIds.add(list.id);

      let permissions: TaskPermission[] | undefined;
      if (list.permissions !== undefined) {
        if (!Array.isArray(list.permissions)) {
          throw new BadRequestException('Task permissions must be an array');
        }
        const permissionIds = new Set<string>();
        permissions = list.permissions.map((entryPermission) => {
          if (!entryPermission || typeof entryPermission !== 'object' || Array.isArray(entryPermission)) {
            throw new BadRequestException('Each task permission must be an object');
          }
          const permission = entryPermission as Record<string, unknown>;
          if (typeof permission.userId !== 'string' || typeof permission.canManageTask !== 'boolean') {
            throw new BadRequestException('Task permission values are invalid');
          }
          if (permissionIds.has(permission.userId)) {
            throw new BadRequestException('Each user can have only one task permission');
          }
          permissionIds.add(permission.userId);
          return { userId: permission.userId, canManageTask: permission.canManageTask };
        });
      }

      const customColor = list.customColor;
      if (customColor !== undefined &&
        (typeof customColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(customColor))) {
        throw new BadRequestException('Task bar colour must be a six-digit hex value');
      }

      const activities = list.activities.map((entryActivity) => {
        if (
          !entryActivity ||
          typeof entryActivity !== 'object' ||
          Array.isArray(entryActivity)
        ) {
          throw new BadRequestException('Each activity must be an object');
        }
        const activity = entryActivity as Record<string, unknown>;
        if (
          typeof activity.id !== 'string' ||
          !activity.id.trim() ||
          typeof activity.title !== 'string'
        ) {
          throw new BadRequestException('Each activity needs an id and title');
        }
        if (activityIds.has(activity.id)) {
          throw new BadRequestException('Activity ids must be unique across the board');
        }
        activityIds.add(activity.id);
        let permissions: ActivityPermission[] | undefined;
        if (activity.permissions !== undefined) {
          if (!Array.isArray(activity.permissions)) {
            throw new BadRequestException('Activity permissions must be an array');
          }
          const permissionIds = new Set<string>();
          permissions = activity.permissions.map((entryPermission) => {
            if (
              !entryPermission ||
              typeof entryPermission !== 'object' ||
              Array.isArray(entryPermission)
            ) {
              throw new BadRequestException('Each activity permission must be an object');
            }
            const permission = entryPermission as Record<string, unknown>;
            if (
              typeof permission.userId !== 'string' ||
              typeof permission.canManageActivity !== 'boolean'
            ) {
              throw new BadRequestException('Activity permission values are invalid');
            }
            if (permissionIds.has(permission.userId)) {
              throw new BadRequestException('Each user can have only one activity permission');
            }
            permissionIds.add(permission.userId);
            return {
              userId: permission.userId,
              canManageActivity: permission.canManageActivity,
            };
          });
        }
        const cleanActivity = this.stripActivityAccess(activity as Activity);
        if (permissions !== undefined) cleanActivity.permissions = permissions;
        return cleanActivity;
      });

      return {
        id: list.id,
        title: list.title,
        color: typeof list.color === 'string' ? list.color : 'stone',
        customColor: typeof customColor === 'string' ? customColor : undefined,
        permissions,
        copySourceId: typeof list.copySourceId === 'string' ? list.copySourceId : undefined,
        activities,
      };
    });
  }

  private stripActivityAccess(activity: Activity): Activity {
    const {
      canEdit: _canEdit,
      canDelete: _canDelete,
      access: _access,
      ...data
    } = activity;
    return data as Activity;
  }

  private listContent(list: IncomingList | StoredList) {
    return {
      id: list.id,
      title: list.title,
      color: list.color,
      customColor: list.customColor,
      activities: list.activities.map((activity) => this.activityContent(activity)),
    };
  }

  private activityContent(activity: Activity) {
    const { permissions: _permissions, ...content } = this.stripActivityAccess(activity);
    return content;
  }

  private same(left: unknown, right: unknown) {
    return JSON.stringify(left) === JSON.stringify(right);
  }

  private hasActivityPermission(
    activity: Activity,
    actorId: string,
    actorRole: UserRole,
    list: StoredList,
  ) {
    if (this.hasTaskPermission(list, actorId, actorRole)) return true;
    return activity.permissions?.some(
      (permission) => permission.userId === actorId && permission.canManageActivity,
    ) ?? false;
  }

  private hasTaskPermission(list: StoredList, actorId: string, actorRole: UserRole) {
    return (
      actorRole === UserRole.SUPER_ADMIN ||
      (actorRole === UserRole.ADMIN && list.createdById === actorId) ||
      (list.permissions?.some(
        (permission) => permission.userId === actorId && permission.canManageTask,
      ) ?? false)
    );
  }

  private canCreateActivities(list: StoredList, actorId: string, actorRole: UserRole) {
    return (
      actorRole === UserRole.SUPER_ADMIN ||
      (actorRole === UserRole.ADMIN && list.createdById === actorId)
    );
  }

  private matchesTaskCopy(source: StoredList, copy: IncomingList) {
    const sourceActivityIds = new Set(source.activities.map((activity) => activity.id));
    const copiedSourceIds = new Set<string>();
    return copy.activities.every((activity) => {
      const sourceId = activity.copySourceActivityId;
      if (!sourceId || !sourceActivityIds.has(sourceId) || copiedSourceIds.has(sourceId)) {
        return false;
      }
      copiedSourceIds.add(sourceId);
      return true;
    });
  }

  private normalizedActivityPermissions(
    activity: Activity,
    legacyPermissions: LegacyTaskListPermission[] = [],
  ) {
    const byUser = new Map<string, ActivityPermission>();
    for (const permission of activity.permissions ?? []) {
      if (permission.canManageActivity) {
        byUser.set(permission.userId, { userId: permission.userId, canManageActivity: true });
      }
    }
    for (const permission of legacyPermissions) {
      if (
        permission.canCreateActivities ||
        permission.canEditActivities ||
        permission.canDeleteActivities
      ) {
        byUser.set(permission.userId, { userId: permission.userId, canManageActivity: true });
      }
    }
    return [...byUser.values()];
  }

  private async serializeBoard(
    lists: StoredList[],
    actorId: string,
    actorRole: UserRole,
    revision: number,
  ) {
    const grants = lists.length
      ? await this.prisma.customTaskListPermission.findMany({
          where: {
            listId: { in: lists.map((list) => list.id) },
            user: { isActive: true, role: { in: EDITABLE_ROLES } },
          },
          orderBy: { userId: 'asc' },
        })
      : [];
    const byList = new Map<string, typeof grants>();
    for (const grant of grants) {
      const current = byList.get(grant.listId) ?? [];
      current.push(grant);
      byList.set(grant.listId, current);
    }

    const permissionUserIds = new Set<string>(grants.map((grant) => grant.userId));
    for (const list of lists) {
      if (list.createdById) permissionUserIds.add(list.createdById);
      for (const permission of list.permissions ?? []) {
        permissionUserIds.add(permission.userId);
      }
      for (const activity of list.activities) {
        for (const permission of activity.permissions ?? []) {
          permissionUserIds.add(permission.userId);
        }
      }
    }
    const activeAssignableUsers = permissionUserIds.size > 0
      ? await this.prisma.user.findMany({
          where: {
            id: { in: [...permissionUserIds] },
            isActive: true,
            role: { in: EDITABLE_ROLES },
          },
          select: { id: true, role: true },
        })
      : [];
    const activeAssignableUserIds = new Set(activeAssignableUsers.map((user) => user.id));
    const activeAssignableRoles = new Map(
      activeAssignableUsers.map((user) => [user.id, user.role]),
    );

    return {
      revision,
      lists: lists.map((list) => {
        const legacyPermissions = (byList.get(list.id) ?? []).filter(
          (permission) => permission.userId !== list.createdById,
        );
        const taskPermissions = (list.permissions ?? []).filter(
          (permission) =>
            permission.canManageTask && activeAssignableUserIds.has(permission.userId),
        );
        const taskPermissionIds = new Set(taskPermissions.map((permission) => permission.userId));
        if (activeAssignableRoles.get(list.createdById) === UserRole.ADMIN) {
          taskPermissionIds.add(list.createdById);
        }
        return {
          id: list.id,
          title: list.title,
          color: list.color,
          customColor: list.customColor,
          activities: list.activities.map((activity) => {
            const { permissions: _storedPermissions, ...activityContent } =
              this.stripActivityAccess(activity);
            const permissions = this.normalizedActivityPermissions(activity, legacyPermissions)
              .filter((permission) => activeAssignableUserIds.has(permission.userId))
              .filter((permission) => !taskPermissionIds.has(permission.userId));
            return {
              ...activityContent,
              access: {
                canManageActivity: this.hasActivityPermission(
                  { ...activity, permissions },
                  actorId,
                  actorRole,
                  { ...list, permissions: taskPermissions },
                ),
              },
              ...(actorRole === UserRole.SUPER_ADMIN ? { permissions } : {}),
            };
          }),
          access: {
            canCreateActivities:
              actorRole !== UserRole.USER &&
              (actorRole === UserRole.SUPER_ADMIN || list.createdById === actorId),
            canManageTask: this.hasTaskPermission(
              { ...list, permissions: taskPermissions },
              actorId,
              actorRole,
            ),
          },
          ...(actorRole === UserRole.SUPER_ADMIN
            ? { ownerId: list.createdById, permissions: taskPermissions }
            : {}),
        };
      }),
    };
  }

  async getBoard(actorId: string, actorRole: UserRole) {
    const board = await this.ensureBoard();
    return this.serializeBoard(
      this.readStoredLists(board.lists),
      actorId,
      actorRole,
      board.revision,
    );
  }

  async replaceBoard(
    actorId: string,
    actorRole: UserRole,
    dto: ReplaceTaskBoardDto,
  ) {
    const incoming = this.parseIncomingLists(dto.lists);
    const board = await this.ensureBoard();

    await this.prisma.$transaction(async (tx) => {
      const currentBoard = await tx.customTaskBoard.findUnique({
        where: { id: BOARD_ID },
      });
      if (!currentBoard || currentBoard.revision !== dto.revision) {
        throw new ConflictException(
          'The task board changed in another session. Reload the page before saving again.',
        );
      }

      const currentLists = this.readStoredLists(currentBoard.lists);
      const grantRows = await tx.customTaskListPermission.findMany();
      const legacyPermissionsByList = new Map<string, LegacyTaskListPermission[]>();
      for (const grant of grantRows) {
        const permissions = legacyPermissionsByList.get(grant.listId) ?? [];
        permissions.push(grant);
        legacyPermissionsByList.set(grant.listId, permissions);
      }

      for (const list of currentLists) {
        const legacyPermissions = (legacyPermissionsByList.get(list.id) ?? []).filter(
          (permission) => permission.userId !== list.createdById,
        );
        list.activities = list.activities.map((activity) => ({
          ...activity,
          permissions: this.normalizedActivityPermissions(activity, legacyPermissions),
        }));
      }

      const currentById = new Map(currentLists.map((list) => [list.id, list]));
      const nextIds = new Set(incoming.map((list) => list.id));
      const nextById = new Map(incoming.map((list) => [list.id, list]));

      if (actorRole !== UserRole.SUPER_ADMIN) {
        for (const next of incoming) {
          if (next.permissions !== undefined) {
            throw new ForbiddenException('Only a super admin can change task permissions');
          }
          if (next.activities.some((activity) => activity.permissions !== undefined)) {
            throw new ForbiddenException('Only a super admin can change activity permissions');
          }
        }
      }

      const oldActivityLocations = new Map<
        string,
        { listId: string; activity: Activity }
      >();
      for (const list of currentLists) {
        for (const activity of list.activities) {
          oldActivityLocations.set(activity.id, { listId: list.id, activity });
        }
      }

      for (const list of incoming) {
        const existingList = currentById.get(list.id);
        if (existingList && list.permissions === undefined) {
          list.permissions = existingList.permissions ?? [];
        }
        for (const activity of list.activities) {
          const existing = oldActivityLocations.get(activity.id);
          if (existing && activity.permissions === undefined) {
            activity.permissions = existing.activity.permissions ?? [];
          }
        }
      }

      if (actorRole === UserRole.USER) {
        for (const next of incoming) {
          if (currentById.has(next.id)) continue;
          const source = next.copySourceId ? currentById.get(next.copySourceId) : undefined;
          if (
            !source ||
            !this.hasTaskPermission(source, actorId, actorRole) ||
            !this.matchesTaskCopy(source, next)
          ) {
            throw new ForbiddenException('Users can only create a task by copying one they can manage');
          }
        }
        const currentExistingOrder = currentLists
          .filter((list) => nextIds.has(list.id))
          .map((list) => list.id);
        const nextExistingOrder = incoming
          .filter((list) => currentById.has(list.id))
          .map((list) => list.id);
        if (!this.same(currentExistingOrder, nextExistingOrder)) {
          throw new ForbiddenException('Users cannot reorder tasks');
        }
        for (const current of currentLists) {
          const next = nextById.get(current.id);
          if (
            next &&
            (current.title !== next.title ||
              current.color !== next.color ||
              current.customColor !== next.customColor) &&
            !this.hasTaskPermission(current, actorId, actorRole)
          ) {
            throw new ForbiddenException('You do not have permission to edit this task');
          }
        }
      }

      if (actorRole !== UserRole.SUPER_ADMIN && actorRole !== UserRole.USER) {
        const currentLockedOrder = currentLists
          .filter(
            (list) =>
              nextIds.has(list.id) && !this.hasTaskPermission(list, actorId, actorRole),
          )
          .map((list) => list.id);
        const nextLockedOrder = incoming
          .filter((list) => {
            const current = currentById.get(list.id);
            return current && !this.hasTaskPermission(current, actorId, actorRole);
          })
          .map((list) => list.id);
        if (!this.same(currentLockedOrder, nextLockedOrder)) {
          throw new ForbiddenException('You cannot reorder another user’s task lists');
        }
      }

      for (const current of currentLists) {
        const next = nextById.get(current.id);
        if (!next) {
          if (!this.hasTaskPermission(current, actorId, actorRole)) {
            throw new ForbiddenException('You do not have permission to delete this task');
          }
          continue;
        }

        const contentChanged = !this.same(this.listContent(current), this.listContent(next));
        if (
          contentChanged &&
          actorRole !== UserRole.SUPER_ADMIN &&
          !this.hasTaskPermission(current, actorId, actorRole)
        ) {
          const onlyActivitiesChanged =
            current.title === next.title &&
            current.color === next.color &&
            current.customColor === next.customColor;
          if (!onlyActivitiesChanged) {
            throw new ForbiddenException('You cannot edit another user’s task list details');
          }
        }
      }

      const newActivityLocations = new Map<string, { listId: string; activity: Activity }>();
      for (const list of incoming) {
        for (const activity of list.activities) {
          newActivityLocations.set(activity.id, { listId: list.id, activity });
        }
      }

      for (const current of currentLists) {
        const next = nextById.get(current.id);
        if (!next) continue;
        const nextActivities = new Map(next.activities.map((activity) => [activity.id, activity]));

        for (const activity of current.activities) {
          const location = newActivityLocations.get(activity.id);
          if (!location) {
            if (!this.hasActivityPermission(activity, actorId, actorRole, current)) {
              throw new ForbiddenException('You cannot delete activities in this task');
            }
            continue;
          }
          if (location.listId !== current.id) {
            if (!this.hasActivityPermission(activity, actorId, actorRole, current)) {
              throw new ForbiddenException('You do not have permission to move this activity');
            }
            continue;
          }
          const nextActivity = nextActivities.get(activity.id)!;
          if (!this.same(this.activityContent(activity), this.activityContent(nextActivity))) {
            if (!this.hasActivityPermission(activity, actorId, actorRole, current)) {
              throw new ForbiddenException('You cannot edit activities in this task');
            }
          }
        }

        const currentOrder = current.activities
          .filter((activity) => nextActivities.has(activity.id))
          .map((activity) => activity.id);
        const nextOrder = next.activities
          .filter((activity) => oldActivityLocations.get(activity.id)?.listId === current.id)
          .map((activity) => activity.id);
        if (!this.same(currentOrder, nextOrder)) {
          const unchangedRestrictedOrder = (order: string[]) =>
            order.filter((activityId) => {
              const activity = oldActivityLocations.get(activityId)?.activity;
              return (
                activity &&
                !this.hasActivityPermission(activity, actorId, actorRole, current)
              );
            });
          if (!this.same(unchangedRestrictedOrder(currentOrder), unchangedRestrictedOrder(nextOrder))) {
            throw new ForbiddenException('You cannot reorder activities in this task');
          }
        }
      }

      for (const next of incoming) {
        const current = currentById.get(next.id);
        for (const activity of next.activities) {
          if (oldActivityLocations.has(activity.id)) continue;
          if (actorRole === UserRole.USER) {
            const source = next.copySourceId ? currentById.get(next.copySourceId) : undefined;
            if (
              !current &&
              source?.activities.some(
                (sourceActivity) => sourceActivity.id === activity.copySourceActivityId,
              )
            ) {
              continue;
            }
            throw new ForbiddenException('Users cannot create activities');
          }
          if (current && !this.canCreateActivities(current, actorId, actorRole)) {
            throw new ForbiddenException('You cannot add activities to this task');
          }
        }
      }

      const storedNext: StoredList[] = incoming.map((list) => {
        const existing = currentById.get(list.id);
        const taskPermissions = list.permissions ?? [];
        if (!existing && actorRole === UserRole.USER && list.copySourceId) {
          taskPermissions.push({ userId: actorId, canManageTask: true });
        }
        return {
          id: list.id,
          title: list.title,
          color: list.color,
          customColor: list.customColor,
          permissions: taskPermissions,
          activities: list.activities.map(({ copySourceActivityId: _copySource, ...activity }) =>
            activity,
          ),
          createdById: existing?.createdById ?? actorId,
        };
      });

      const permissionUserIds = new Set<string>();
      for (const list of storedNext) {
        if (list.createdById) permissionUserIds.add(list.createdById);
        for (const permission of list.permissions ?? []) permissionUserIds.add(permission.userId);
        for (const activity of list.activities) {
          for (const permission of activity.permissions ?? []) permissionUserIds.add(permission.userId);
        }
      }
      const validUsers = permissionUserIds.size > 0
        ? await tx.user.findMany({
            where: {
              id: { in: [...permissionUserIds] },
              isActive: true,
              role: { in: EDITABLE_ROLES },
            },
            select: { id: true, role: true },
          })
        : [];
      const validUserIds = new Set(validUsers.map((user) => user.id));
      const validUserRoles = new Map(validUsers.map((user) => [user.id, user.role]));
      for (const list of storedNext) {
        list.permissions = (list.permissions ?? []).filter(
          (permission) =>
            permission.canManageTask &&
            validUserIds.has(permission.userId) &&
            !(permission.userId === list.createdById && validUserRoles.get(permission.userId) === UserRole.ADMIN),
        );
        const inheritedPermissionIds = new Set(
          list.permissions.map((permission) => permission.userId),
        );
        if (validUserRoles.get(list.createdById) === UserRole.ADMIN) {
          inheritedPermissionIds.add(list.createdById);
        }
        for (const activity of list.activities) {
          activity.permissions = (activity.permissions ?? []).filter(
            (permission) =>
              validUserIds.has(permission.userId) &&
              !inheritedPermissionIds.has(permission.userId),
          );
        }
      }

      const legacyListIds = currentLists.map((list) => list.id);
      if (legacyListIds.length > 0) {
        await tx.customTaskListPermission.deleteMany({
          where: { listId: { in: legacyListIds } },
        });
      }

      const update = await tx.customTaskBoard.updateMany({
        where: { id: BOARD_ID, revision: dto.revision },
        data: {
          lists: storedNext as unknown as Prisma.InputJsonValue,
          revision: { increment: 1 },
        },
      });
      if (update.count !== 1) {
        throw new ConflictException(
          'The task board changed in another session. Reload the page before saving again.',
        );
      }
    });

    const updatedBoard = await this.ensureBoard();
    return this.serializeBoard(
      this.readStoredLists(updatedBoard.lists),
      actorId,
      actorRole,
      updatedBoard.revision,
    );
  }
}
