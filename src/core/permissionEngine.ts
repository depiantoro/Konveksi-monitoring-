import { ReportStatus, UserRole } from './enums';

export enum Permission {
  VIEW_ORG_DASHBOARD = 'VIEW_ORG_DASHBOARD',
  MANAGE_USERS = 'MANAGE_USERS',
  CREATE_TASK = 'CREATE_TASK',
  ASSIGN_TASK = 'ASSIGN_TASK',
  ADD_TASK_IMAGE = 'ADD_TASK_IMAGE',
  VIEW_PAYROLL = 'VIEW_PAYROLL',
  MANAGE_PAYROLL = 'MANAGE_PAYROLL',
  SUBMIT_REPORT = 'SUBMIT_REPORT',
  VALIDATE_REPORT = 'VALIDATE_REPORT',
  VIEW_ALL_REPORTS = 'VIEW_ALL_REPORTS',
  VIEW_TEAM_REPORTS = 'VIEW_TEAM_REPORTS',
  VIEW_ANALYTICS = 'VIEW_ANALYTICS',
  MANAGE_SETTINGS = 'MANAGE_SETTINGS',
  VIEW_AUDIT_LOGS = 'VIEW_AUDIT_LOGS',
}

const DEFAULT_GRANTS: Record<UserRole, Set<Permission>> = {
  [UserRole.OWNER]: new Set(Object.values(Permission)),
  [UserRole.ADMIN]: new Set([
    Permission.MANAGE_USERS,
    Permission.CREATE_TASK,
    Permission.ASSIGN_TASK,
    Permission.SUBMIT_REPORT,
    Permission.VALIDATE_REPORT,
    Permission.VIEW_ALL_REPORTS,
    Permission.VIEW_TEAM_REPORTS,
    Permission.VIEW_ANALYTICS,
    Permission.MANAGE_SETTINGS,
    Permission.VIEW_AUDIT_LOGS,
  ]),
  [UserRole.SUPERVISOR]: new Set([
    Permission.CREATE_TASK,
    Permission.ASSIGN_TASK,
    Permission.SUBMIT_REPORT,
    Permission.VALIDATE_REPORT,
    Permission.VIEW_TEAM_REPORTS,
    Permission.VIEW_ANALYTICS,
  ]),
  [UserRole.KARYAWAN]: new Set([Permission.SUBMIT_REPORT]),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return DEFAULT_GRANTS[role]?.has(permission) ?? false;
}

export function canEditReport(status: ReportStatus, role: UserRole): boolean {
  if (status === ReportStatus.APPROVED) return false;
  if (role === UserRole.OWNER || role === UserRole.ADMIN) return true;
  return status !== ReportStatus.SUBMITTED;
}

export function shouldQueueConflict(
  localStatus: ReportStatus,
  localVersion: number,
  remoteVersion: number
): boolean {
  return localStatus === ReportStatus.APPROVED && remoteVersion !== localVersion;
}
