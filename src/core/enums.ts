export enum UserRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  SUPERVISOR = 'SUPERVISOR',
  KARYAWAN = 'KARYAWAN',
}

export const USER_ROLE_META: Record<UserRole, { level: number; label: string; shortCode: string }> = {
  [UserRole.OWNER]: { level: 1, label: 'Owner', shortCode: 'OWN' },
  [UserRole.ADMIN]: { level: 2, label: 'Admin', shortCode: 'ADM' },
  [UserRole.SUPERVISOR]: { level: 3, label: 'Supervisor', shortCode: 'SPV' },
  [UserRole.KARYAWAN]: { level: 4, label: 'Karyawan', shortCode: 'KRY' },
};

export function roleFromName(name: string): UserRole {
  if (name === UserRole.OWNER || name === UserRole.ADMIN || name === UserRole.SUPERVISOR || name === UserRole.KARYAWAN) {
    return name;
  }
  return UserRole.KARYAWAN;
}

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  OVERDUE = 'OVERDUE',
}

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  [TaskStatus.PENDING]: 'Menunggu',
  [TaskStatus.IN_PROGRESS]: 'Berjalan',
  [TaskStatus.COMPLETED]: 'Selesai',
  [TaskStatus.OVERDUE]: 'Terlambat',
};

export enum ReportMethod {
  FORM = 'FORM',
  PHOTO = 'PHOTO',
  OCR = 'OCR',
}

export const REPORT_METHOD_LABELS: Record<ReportMethod, string> = {
  [ReportMethod.FORM]: 'Formulir',
  [ReportMethod.PHOTO]: 'Foto',
  [ReportMethod.OCR]: 'OCR',
};

export enum ReportStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REVISION_REQUIRED = 'REVISION_REQUIRED',
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  [ReportStatus.DRAFT]: 'Draf',
  [ReportStatus.SUBMITTED]: 'Menunggu Pemeriksaan',
  [ReportStatus.APPROVED]: 'Disetujui',
  [ReportStatus.REVISION_REQUIRED]: 'Perlu Revisi',
};

export enum SyncStatus {
  LOCAL_ONLY = 'LOCAL_ONLY',
  PENDING = 'PENDING',
  SYNCED = 'SYNCED',
  CONFLICT_REVIEW = 'CONFLICT_REVIEW',
}

export const SYNC_STATUS_LABELS: Record<SyncStatus, string> = {
  [SyncStatus.LOCAL_ONLY]: 'Lokal',
  [SyncStatus.PENDING]: 'Menunggu Sinkronisasi',
  [SyncStatus.SYNCED]: 'Tersinkron',
  [SyncStatus.CONFLICT_REVIEW]: 'Konflik — Perlu Tinjauan',
};

export enum WorkDomain {
  MANUFACTURING = 'MANUFACTURING',
  ADMINISTRATION = 'ADMINISTRATION',
  RETAIL_WAREHOUSE = 'RETAIL_WAREHOUSE',
  FIELD_WORK = 'FIELD_WORK',
  CONSTRUCTION = 'CONSTRUCTION',
  SERVICES = 'SERVICES',
}

export const WORK_DOMAIN_LABELS: Record<WorkDomain, string> = {
  [WorkDomain.MANUFACTURING]: 'Produksi & Manufaktur',
  [WorkDomain.ADMINISTRATION]: 'Administrasi',
  [WorkDomain.RETAIL_WAREHOUSE]: 'Toko & Gudang',
  [WorkDomain.FIELD_WORK]: 'Pekerjaan Lapangan',
  [WorkDomain.CONSTRUCTION]: 'Proyek & Konstruksi',
  [WorkDomain.SERVICES]: 'Jasa & Layanan',
};

export const WORK_DOMAIN_LIST: string[] = Object.values(WORK_DOMAIN_LABELS);
