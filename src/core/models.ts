import { UserRole } from './enums';

export interface Organization {
  id: string;
  name: string;
  industryType: string;
  version: number;
  updatedAt: number;
}

export interface Role {
  id: string;
  organizationId: string;
  name: string;
  level: number;
  description: string;
}

export interface PermissionRecord {
  id: string;
  organizationId: string;
  roleId: string;
  permissionKey: string;
  isAllowed: boolean;
}

export interface User {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  departmentId: string | null;
  isActive: boolean;
  version: number;
  updatedAt: number;
}

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  workDomain: string;
  location: string;
  version: number;
  updatedAt: number;
}

export interface Team {
  id: string;
  organizationId: string;
  departmentId: string;
  name: string;
  supervisorUserId: string | null;
}

export interface Employee {
  id: string;
  organizationId: string;
  userId: string | null;
  departmentId: string;
  teamId: string | null;
  employeeCode: string;
  fullName: string;
  position: string;
  phone: string;
  status: string;
  idType: string;
  idNumber: string;
  idPhotoPath: string;
  profilePhotoPath: string;
  address: string;
  joinDate: string;
  taskRateRupiah: number;
  bonusRupiah: number;
  deductionRupiah: number;
  payrollStatus: 'Belum' | 'Lunas';
  payrollNote: string;
  lastPaidAt: number | null;
  version: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  organizationId: string;
  name: string;
  workDomain: string;
  location: string;
  status: string;
  version: number;
  updatedAt: number;
}

export interface Task {
  id: string;
  organizationId: string;
  projectId: string | null;
  departmentId: string;
  title: string;
  instruction: string;
  workDomain: string;
  location: string;
  status: string;
  priority: 'Normal' | 'Sedang' | 'Tinggi';
  progressPercent: number;
  dueAt: number;
  imagePath: string | null;
  imageFileName: string | null;
  createdBy: string;
  version: number;
  updatedAt: number;
  updatedBy: string;
}

export interface TaskAssignment {
  id: string;
  organizationId: string;
  taskId: string;
  employeeId: string;
  teamId: string | null;
  assignedBy: string;
  assignedAt: number;
}

export interface TaskChecklist {
  id: string;
  organizationId: string;
  taskId: string;
  title: string;
  isDone: boolean;
  sortOrder: number;
  updatedAt: number;
}

export interface ReportTemplate {
  id: string;
  organizationId: string;
  name: string;
  workDomain: string;
  schemaJson: string;
  isActive: boolean;
}

export interface Report {
  id: string;
  organizationId: string;
  reportNumber: string;
  templateId: string | null;
  taskId: string | null;
  departmentId: string;
  teamId: string | null;
  authorUserId: string;
  authorName: string;
  method: string;
  activitySummary: string;
  outputQuantity: string;
  obstacleNote: string;
  extraNote: string;
  status: string;
  syncStatus: string;
  revisionNote: string | null;
  version: number;
  createdAt: number;
  updatedAt: number;
  updatedBy: string;
}

export interface ReportAttachment {
  id: string;
  organizationId: string;
  reportId: string;
  fileName: string;
  localPath: string;
  mimeType: string;
  isEvidenceLocked: boolean;
  createdAt: number;
}

export interface OcrResult {
  id: string;
  organizationId: string;
  reportId: string | null;
  imagePath: string;
  rawText: string;
  mappedJson: string;
  qualityWarning: string | null;
  isReviewedByUser: boolean;
  createdAt: number;
}

export interface Approval {
  id: string;
  organizationId: string;
  reportId: string;
  reviewerUserId: string;
  reviewerName: string;
  decision: string;
  note: string;
  reviewedAt: number;
}

export interface NotificationItem {
  id: string;
  organizationId: string;
  targetUserId: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: number;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  actorUserId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: number;
}

export interface SyncQueueItem {
  id: string;
  organizationId: string;
  entityType: string;
  entityId: string;
  operation: 'CREATE' | 'UPDATE' | 'APPROVE';
  payloadVersion: number;
  idempotencyKey: string;
  status: string;
  retryCount: number;
  lastError: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ActiveSession {
  userId: string;
  organizationId: string;
  fullName: string;
  email: string;
  role: UserRole;
  departmentId: string | null;
  expiresAtMillis: number;
}

export interface BackupMeta {
  fileName: string;
  createdAt: number;
  byteSize: number;
}

export interface WorkflowDbState {
  organization: Organization;
  roles: Role[];
  users: User[];
  departments: Department[];
  teams: Team[];
  employees: Employee[];
  projects: Project[];
  tasks: Task[];
  taskAssignments: TaskAssignment[];
  taskChecklists: TaskChecklist[];
  reportTemplates: ReportTemplate[];
  reports: Report[];
  reportAttachments: ReportAttachment[];
  ocrResults: OcrResult[];
  approvals: Approval[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  syncQueue: SyncQueueItem[];
  backups: BackupMeta[];
}

export interface OcrMappedDraft {
  rawText: string;
  activity: string;
  quantity: string;
  obstacle: string;
  extraNote: string;
  qualityWarning: string | null;
}

export interface PendingOcrPayload {
  imageDataUrl: string;
  fileName: string;
  draft: OcrMappedDraft;
}

export interface EmployeePayrollSummary {
  employee: Employee;
  completedTaskCount: number;
  baseWageRupiah: number;
  bonusRupiah: number;
  deductionRupiah: number;
  totalWageRupiah: number;
}
