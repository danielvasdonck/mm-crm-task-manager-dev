import { UserRole } from '@prisma/client';

export enum Permission {
  // Users
  USERS_READ = 'users:read',
  USERS_CREATE = 'users:create',
  USERS_UPDATE = 'users:update',
  USERS_DELETE = 'users:delete',
  USERS_MANAGE_ROLES = 'users:manage_roles',

  // Clients & contacts
  CLIENTS_READ = 'clients:read',
  CLIENTS_WRITE = 'clients:write',
  CLIENTS_DELETE = 'clients:delete',
  CONTACTS_READ = 'contacts:read',
  CONTACTS_WRITE = 'contacts:write',
  CONTACTS_DELETE = 'contacts:delete',

  // Deals & projects
  DEALS_READ = 'deals:read',
  DEALS_WRITE = 'deals:write',
  DEALS_DELETE = 'deals:delete',
  PROJECTS_READ = 'projects:read',
  PROJECTS_WRITE = 'projects:write',
  PROJECTS_DELETE = 'projects:delete',

  // Leads pipeline
  LEADS_READ = 'leads:read',
  LEADS_WRITE = 'leads:write',
  LEADS_DELETE = 'leads:delete',
  LEADS_APPROVE = 'leads:approve',
  LEADS_RUN_AI = 'leads:run_ai',

  // Documents & attachments
  DOCUMENTS_READ = 'documents:read',
  DOCUMENTS_WRITE = 'documents:write',
  DOCUMENTS_DELETE = 'documents:delete',
  ATTACHMENTS_READ = 'attachments:read',
  ATTACHMENTS_WRITE = 'attachments:write',
  ATTACHMENTS_DELETE = 'attachments:delete',

  // Integrations & system
  GMAIL_MANAGE = 'gmail:manage',
  AI_USAGE_READ = 'ai_usage:read',
  PLAYBOOK_MANAGE = 'playbook:manage',
  SETTINGS_MANAGE = 'settings:manage',

  // Tasks
  TASKS_READ = 'tasks:read',
  TASKS_READ_TEAM = 'tasks:read_team',
  TASKS_ASSIGN = 'tasks:assign',
  TASKS_MANAGE = 'tasks:manage',
  TASKS_COMPLETE = 'tasks:complete',

  // Sales
  SALES_READ = 'sales:read',
  SALES_MANAGE_TARGETS = 'sales:manage_targets',
}

export { UserRole };

const USER_PERMISSIONS: Permission[] = [
  Permission.CLIENTS_READ,
  Permission.CONTACTS_READ,
  Permission.CONTACTS_WRITE,
  Permission.DEALS_READ,
  Permission.DEALS_WRITE,
  Permission.PROJECTS_READ,
  Permission.LEADS_READ,
  Permission.LEADS_WRITE,
  Permission.DOCUMENTS_READ,
  Permission.DOCUMENTS_WRITE,
  Permission.ATTACHMENTS_READ,
  Permission.ATTACHMENTS_WRITE,
  Permission.TASKS_READ,
  Permission.TASKS_COMPLETE,
  Permission.SALES_READ,
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...USER_PERMISSIONS,
  Permission.CLIENTS_WRITE,
  Permission.CLIENTS_DELETE,
  Permission.CONTACTS_DELETE,
  Permission.DEALS_DELETE,
  Permission.PROJECTS_WRITE,
  Permission.PROJECTS_DELETE,
  Permission.LEADS_DELETE,
  Permission.LEADS_APPROVE,
  Permission.LEADS_RUN_AI,
  Permission.DOCUMENTS_DELETE,
  Permission.ATTACHMENTS_DELETE,
  Permission.USERS_READ,
  Permission.USERS_CREATE,
  Permission.USERS_UPDATE,
  Permission.USERS_DELETE,
  Permission.PLAYBOOK_MANAGE,
  Permission.TASKS_ASSIGN,
  Permission.TASKS_READ_TEAM,
  Permission.TASKS_MANAGE,
  Permission.SALES_MANAGE_TARGETS,
  Permission.SALES_READ,
];

const SUPER_ADMIN_PERMISSIONS: Permission[] = Object.values(Permission);

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.USER]: USER_PERMISSIONS,
  [UserRole.ADMIN]: ADMIN_PERMISSIONS,
  [UserRole.SUPER_ADMIN]: SUPER_ADMIN_PERMISSIONS,
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyPermission(
  role: UserRole,
  permissions: Permission[],
): boolean {
  return permissions.some((p) => hasPermission(role, p));
}
