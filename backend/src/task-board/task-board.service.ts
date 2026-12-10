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

type ActivityRosterPerson = {
  userId: string;
  name: string;
  role: UserRole;
};

type ActivityPermissionRosterPerson = ActivityRosterPerson & {
  source: 'task' | 'activity';
};

type TaskGroup = {
  id: string;
  name: string;
};

type Activity = Record<string, unknown> & {
  id: string;
  title: string;
  copySourceActivityId?: string;
  assigneeIds?: string[];
  assigneeId?: string;
  assigneeRoster?: ActivityRosterPerson[];
  permissionRoster?: ActivityPermissionRosterPerson[];
  permissions?: ActivityPermission[];
  access?: { canManageActivity: boolean };
};

type StoredList = {
  id: string;
  title: string;
  color: string;
  customColor?: string;
  groupId?: string;
  permissions?: TaskPermission[];
  activities: Activity[];
  createdById: string;
};

type IncomingList = {
  id: string;
  title: string;
  color: string;
  customColor?: string;
  groupId?: string | null;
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
    const boardValue =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
    const storedLists = Array.isArray(value)
      ? value
      : Array.isArray(boardValue?.lists)
        ? boardValue.lists
        : [];
    return storedLists.flatMap((entry) => {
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
            return typeof permission.userId === 'string' && typeof permission.canManageTask === 'boolean'
              ? [{ userId: permission.userId, canManageTask: permission.canManageTask }]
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
          groupId: typeof item.groupId === 'string' ? item.groupId : undefined,
          permissions,
          activities: activities.map((activity) => {
            const legacyAssigneeId = activity.assigneeId;
            const assigneeIds = Array.isArray(activity.assigneeIds)
              ? [...new Set(activity.assigneeIds.filter(
                  (id): id is string => typeof id === 'string' && Boolean(id.trim()),
                ))]
              : typeof legacyAssigneeId === 'string' && legacyAssigneeId.trim()
                ? [legacyAssigneeId]
                : undefined;
            const { assigneeId: _legacyAssigneeId, ...activityData } = activity;
            return this.stripActivityAccess({
              ...activityData,
              ...(assigneeIds === undefined ? {} : { assigneeIds }),
            } as Activity);
          }),
          createdById: typeof item.createdById === 'string' ? item.createdById : '',
        },
      ];
    });
  }

  private readStoredGroups(value: Prisma.JsonValue): TaskGroup[] {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    const storedGroups = (value as Record<string, unknown>).groups;
    if (!Array.isArray(storedGroups)) return [];
    return storedGroups.flatMap((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
      const group = entry as Record<string, unknown>;
      return typeof group.id === 'string' && typeof group.name === 'string'
        ? [{ id: group.id, name: group.name }]
        : [];
    });
  }

  private parseIncomingGroups(value: unknown): TaskGroup[] {
    if (!Array.isArray(value)) {
      throw new BadRequestException('Task board groups must be an array');
    }
    const groupIds = new Set<string>();
    return value.map((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new BadRequestException('Each task group must be an object');
      }
      const group = entry as Record<string, unknown>;
      if (
        typeof group.id !== 'string' ||
        !group.id.trim() ||
        typeof group.name !== 'string' ||
        !group.name.trim()
      ) {
        throw new BadRequestException('Each task group needs an id and name');
      }
      if (groupIds.has(group.id)) {
        throw new BadRequestException('Task group ids must be unique');
      }
      groupIds.add(group.id);
      return { id: group.id, name: group.name.trim() };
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
      if (
        list.groupId !== undefined &&
        list.groupId !== null &&
        typeof list.groupId !== 'string'
      ) {
        throw new BadRequestException('Task group id is invalid');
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
        let assigneeIds: string[] | undefined;
        const rawAssigneeIds = activity.assigneeIds !== undefined
          ? activity.assigneeIds
          : activity.assigneeId !== undefined
            ? [activity.assigneeId]
            : undefined;
        if (rawAssigneeIds !== undefined) {
          if (!Array.isArray(rawAssigneeIds)) {
            throw new BadRequestException('Activity assignees must be an array of user ids');
          }
          const assigneeIdSet = new Set<string>();
          assigneeIds = rawAssigneeIds.map((entryAssigneeId) => {
            if (typeof entryAssigneeId !== 'string' || !entryAssigneeId.trim()) {
              throw new BadRequestException('Each activity assignee needs a user id');
            }
            if (assigneeIdSet.has(entryAssigneeId)) {
              throw new BadRequestException('Each person can only be assigned once per activity');
            }
            assigneeIdSet.add(entryAssigneeId);
            return entryAssigneeId;
          });
        }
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
        const { assigneeId: _legacyAssigneeId, ...activityData } = activity;
        const cleanActivity = this.stripActivityAccess({
          ...activityData,
          ...(assigneeIds === undefined ? {} : { assigneeIds }),
        } as Activity);
        if (assigneeIds !== undefined) cleanActivity.assigneeIds = assigneeIds;
        if (permissions !== undefined) cleanActivity.permissions = permissions;
        return cleanActivity;
      });

      return {
        id: list.id,
        title: list.title,
        color: typeof list.color === 'string' ? list.color : 'stone',
        customColor: typeof customColor === 'string' ? customColor : undefined,
        groupId:
          typeof list.groupId === 'string' && list.groupId.trim()
            ? list.groupId
            : list.groupId === null || list.groupId === ''
              ? null
              : undefined,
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
      assigneeId: _legacyAssigneeId,
      assigneeRoster: _assigneeRoster,
      permissionRoster: _permissionRoster,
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
      groupId: list.groupId,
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
    if (actorRole === UserRole.SUPER_ADMIN) return true;
    const activityOverride = activity.permissions?.find(
      (permission) => permission.userId === actorId,
    );
    if (activityOverride) return activityOverride.canManageActivity;
    return this.hasTaskPermission(list, actorId, actorRole);
  }

  private hasTaskPermission(list: StoredList, actorId: string, actorRole: UserRole) {
    if (actorRole === UserRole.SUPER_ADMIN) return true;
    const taskOverride = list.permissions?.find((permission) => permission.userId === actorId);
    if (taskOverride) return taskOverride.canManageTask;
    return actorRole === UserRole.ADMIN && list.createdById === actorId;
  }

  private canCreateActivities(list: StoredList, actorId: string, actorRole: UserRole) {
    if (actorRole === UserRole.SUPER_ADMIN) return true;
    const taskOverride = list.permissions?.find((permission) => permission.userId === actorId);
    if (taskOverride?.canManageTask === false) return false;
    return actorRole === UserRole.ADMIN && list.createdById === actorId;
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
    for (const permission of legacyPermissions) {
      if (
        permission.canCreateActivities ||
        permission.canEditActivities ||
        permission.canDeleteActivities
      ) {
        byUser.set(permission.userId, { userId: permission.userId, canManageActivity: true });
      }
    }
    for (const permission of activity.permissions ?? []) {
      byUser.set(permission.userId, permission);
    }
    return [...byUser.values()];
  }

  private async serializeBoard(
    lists: StoredList[],
    groups: TaskGroup[],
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
        for (const assigneeId of activity.assigneeIds ?? []) {
          permissionUserIds.add(assigneeId);
        }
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
          select: { id: true, name: true, role: true },
        })
      : [];
    const activeAssignableUserIds = new Set(activeAssignableUsers.map((user) => user.id));
    const activeAssignableUsersById = new Map(
      activeAssignableUsers.map((user) => [user.id, user]),
    );
    const activeAssignableRoles = new Map(
      activeAssignableUsers.map((user) => [user.id, user.role]),
    );

    return {
      revision,
      groups,
      lists: lists.map((list) => {
        const legacyPermissions = (byList.get(list.id) ?? []).filter(
          (permission) => permission.userId !== list.createdById,
        );
        const taskPermissions = (list.permissions ?? []).filter(
          (permission) =>
            activeAssignableUserIds.has(permission.userId),
        );
        const taskPermissionIds = new Set(
          taskPermissions
            .filter((permission) => permission.canManageTask)
            .map((permission) => permission.userId),
        );
        const ownerOverride = taskPermissions.find(
          (permission) => permission.userId === list.createdById,
        );
        if (
          activeAssignableRoles.get(list.createdById) === UserRole.ADMIN &&
          ownerOverride?.canManageTask !== false
        ) {
          taskPermissionIds.add(list.createdById);
        }
        return {
          id: list.id,
          title: list.title,
          color: list.color,
          customColor: list.customColor,
          groupId: list.groupId,
          activities: list.activities.map((activity) => {
            const { permissions: _storedPermissions, ...activityContent } =
              this.stripActivityAccess(activity);
            const permissions = this.normalizedActivityPermissions(activity, legacyPermissions)
              .filter((permission) => activeAssignableUserIds.has(permission.userId))
              .filter(
                (permission) =>
                  !taskPermissionIds.has(permission.userId) || !permission.canManageActivity,
              );
            const activityWithPermissions = { ...activity, permissions };
            const activityList = { ...list, permissions: taskPermissions };
            const permissionRoster = activeAssignableUsers.flatMap((candidate) => {
              if (
                !this.hasActivityPermission(
                  activityWithPermissions,
                  candidate.id,
                  candidate.role,
                  activityList,
                )
              ) {
                return [];
              }
              return [{
                userId: candidate.id,
                name: candidate.name,
                role: candidate.role,
                source: taskPermissionIds.has(candidate.id) ? 'task' as const : 'activity' as const,
              }];
            });
            const assigneeRoster = (activity.assigneeIds ?? []).flatMap((userId) => {
              const candidate = activeAssignableUsersById.get(userId);
              return candidate
                ? [{ userId, name: candidate.name, role: candidate.role }]
                : [];
            });
            return {
              ...activityContent,
              ...(activity.assigneeIds === undefined
                ? {}
                : {
                    assigneeIds: activity.assigneeIds.filter((userId) =>
                      activeAssignableUserIds.has(userId),
                    ),
                  }),
              assigneeRoster,
              permissionRoster,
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
              this.canCreateActivities(
                { ...list, permissions: taskPermissions },
                actorId,
                actorRole,
              ),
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
      this.readStoredGroups(board.lists),
      actorId,
      actorRole,
      board.revision,
    );
  }

  async getAssignableActivityUsers(actorId: string, actorRole: UserRole) {
    if (actorRole !== UserRole.SUPER_ADMIN) {
      const board = await this.ensureBoard();
      const lists = this.readStoredLists(board.lists);
      const legacyGrants = lists.length > 0
        ? await this.prisma.customTaskListPermission.findMany({
            where: {
              listId: { in: lists.map((list) => list.id) },
              user: { isActive: true, role: { in: EDITABLE_ROLES } },
            },
          })
        : [];
      const legacyPermissionsByList = new Map<string, LegacyTaskListPermission[]>();
      for (const grant of legacyGrants) {
        const grants = legacyPermissionsByList.get(grant.listId) ?? [];
        grants.push(grant);
        legacyPermissionsByList.set(grant.listId, grants);
      }
      const canManageActivity = lists.some((list) => {
        const legacyPermissions = (legacyPermissionsByList.get(list.id) ?? []).filter(
          (permission) => permission.userId !== list.createdById,
        );
        return list.activities.some((activity) =>
          this.hasActivityPermission(
            { ...activity, permissions: this.normalizedActivityPermissions(activity, legacyPermissions) },
            actorId,
            actorRole,
            list,
          ),
        );
      });
      if (!canManageActivity) return [];
    }

    return this.prisma.user.findMany({
      where: { isActive: true, role: { in: EDITABLE_ROLES } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, role: true },
    });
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
      const currentGroups = this.readStoredGroups(currentBoard.lists);
      const incomingGroups =
        dto.groups === undefined ? currentGroups : this.parseIncomingGroups(dto.groups);
      if (actorRole !== UserRole.SUPER_ADMIN && !this.same(currentGroups, incomingGroups)) {
        throw new ForbiddenException('Only a super admin can manage task groups');
      }
      const validGroupIds = new Set(incomingGroups.map((group) => group.id));
      for (const list of incoming) {
        if (typeof list.groupId === 'string' && !validGroupIds.has(list.groupId)) {
          throw new BadRequestException('A task refers to a group that does not exist');
        }
      }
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
        if (actorRole !== UserRole.SUPER_ADMIN && existingList) {
          const nextGroupId =
            list.groupId === undefined
              ? existingList.groupId
              : list.groupId || undefined;
          if (nextGroupId !== existingList.groupId && !this.hasTaskPermission(existingList, actorId, actorRole)) {
            throw new ForbiddenException('You do not have permission to move this task between groups');
          }
        }
        for (const activity of list.activities) {
          const existing = oldActivityLocations.get(activity.id);
          if (existing && activity.permissions === undefined) {
            activity.permissions = existing.activity.permissions ?? [];
          }
          if (existing && activity.assigneeIds === undefined) {
            activity.assigneeIds = existing.activity.assigneeIds;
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

      if (actorRole !== UserRole.SUPER_ADMIN) {
        const currentRetainedLists = currentLists.filter((list) => nextIds.has(list.id));
        const nextRetainedLists = incoming.filter((list) => currentById.has(list.id));
        for (let index = 0; index < currentRetainedLists.length; index += 1) {
          const current = currentRetainedLists[index];
          const next = nextRetainedLists[index];
          if (
            current &&
            next &&
            !this.hasTaskPermission(current, actorId, actorRole) &&
            next.id !== current.id
          ) {
            throw new ForbiddenException(
              'You can only reorder tasks you have permission to manage',
            );
          }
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
            const existingDestination = currentById.get(location.listId);
            const destinationIsNewAndOwnedByActor =
              !existingDestination &&
              (actorRole === UserRole.ADMIN ||
                (actorRole === UserRole.USER &&
                  Boolean(nextById.get(location.listId)?.copySourceId)));
            if (
              !this.hasActivityPermission(activity, actorId, actorRole, current) ||
              !(existingDestination
                ? this.hasTaskPermission(existingDestination, actorId, actorRole)
                : actorRole === UserRole.SUPER_ADMIN || destinationIsNewAndOwnedByActor)
            ) {
              throw new ForbiddenException(
                'You need permission to manage the destination task before moving an activity there',
              );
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
        const copySource = list.copySourceId ? currentById.get(list.copySourceId) : undefined;
        const taskPermissions = list.permissions ?? [];
        if (!existing && actorRole === UserRole.USER && list.copySourceId) {
          taskPermissions.push({ userId: actorId, canManageTask: true });
        }
        return {
          id: list.id,
          title: list.title,
          color: list.color,
          customColor: list.customColor,
          groupId:
            list.groupId === undefined
              ? existing?.groupId ?? copySource?.groupId
              : list.groupId || undefined,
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
          for (const assigneeId of activity.assigneeIds ?? []) permissionUserIds.add(assigneeId);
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
          (permission) => validUserIds.has(permission.userId),
        );
        const inheritedPermissionIds = new Set(
          list.permissions
            .filter((permission) => permission.canManageTask)
            .map((permission) => permission.userId),
        );
        const ownerOverride = list.permissions.find(
          (permission) => permission.userId === list.createdById,
        );
        if (
          validUserRoles.get(list.createdById) === UserRole.ADMIN &&
          ownerOverride?.canManageTask !== false
        ) {
          inheritedPermissionIds.add(list.createdById);
        }
        for (const activity of list.activities) {
          activity.assigneeIds = (activity.assigneeIds ?? []).filter((userId) =>
            validUserIds.has(userId),
          );
          activity.permissions = (activity.permissions ?? []).filter(
            (permission) =>
              validUserIds.has(permission.userId) &&
              (!inheritedPermissionIds.has(permission.userId) || !permission.canManageActivity),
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
          lists: {
            groups: incomingGroups,
            lists: storedNext,
          } as unknown as Prisma.InputJsonValue,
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
      this.readStoredGroups(updatedBoard.lists),
      actorId,
      actorRole,
      updatedBoard.revision,
    );
  }
}
