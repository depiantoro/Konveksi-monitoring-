import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ReportStatus,
  roleFromName,
  SyncStatus,
  TaskStatus,
  UserRole,
  WORK_DOMAIN_LABELS,
  WorkDomain,
} from './enums';
import type {
  ActiveSession,
  AuditLog,
  Department,
  Employee,
  NotificationItem,
  Report,
  Task,
  Team,
} from './models';
import { DEMO_ORG_ID } from './seedData';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeDocId,
} from '../lib/firebase';

const MAX_QUERY_LIMIT = 50;

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export interface CloudUserContext {
  session: ActiveSession;
  isAdmin: boolean;
}

export interface CloudSnapshot {
  departments: Department[];
  teams: Team[];
  employees: Employee[];
  tasks: Task[];
  reports: Report[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  seedInitialized: boolean;
}

export async function ensureCloudUserProfile(user: FirebaseUser): Promise<CloudUserContext> {
  const uid = sanitizeDocId(user.uid);
  const email = (user.email ?? '').trim().toLowerCase();
  const isBootstrapped = Boolean(user.emailVerified && email === BOOTSTRAP_ADMIN_EMAIL);

  let isAdminUser = isBootstrapped;
  if (!isAdminUser) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      isAdminUser = adminSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
    }
  }

  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  let role: UserRole = isBootstrapped ? UserRole.OWNER : UserRole.KARYAWAN;
  let fullName = clampStr(user.displayName || email.split('@')[0] || 'Pengguna Saputra', 120);
  let departmentId: string | null = null;
  let organizationId = DEMO_ORG_ID;

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid,
        organizationId: DEMO_ORG_ID,
        fullName,
        role: isAdminUser ? UserRole.OWNER : UserRole.KARYAWAN,
        isActive: true,
        version: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(privateRef, {
        uid,
        email: clampStr(email || 'unknown@saputra.local', 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      role = isAdminUser ? UserRole.OWNER : UserRole.KARYAWAN;
    } else {
      const data = snap.data();
      role = isBootstrapped ? UserRole.OWNER : roleFromName(String(data.role ?? UserRole.KARYAWAN));
      fullName = clampStr(String(data.fullName ?? fullName), 120);
      departmentId = typeof data.departmentId === 'string' && data.departmentId ? data.departmentId : null;
      organizationId = typeof data.organizationId === 'string' && data.organizationId ? data.organizationId : DEMO_ORG_ID;
      if (role === UserRole.OWNER || role === UserRole.ADMIN) {
        isAdminUser = isAdminUser || isBootstrapped;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  return {
    isAdmin: isAdminUser,
    session: {
      userId: uid,
      organizationId,
      fullName,
      email,
      role,
      departmentId,
      expiresAtMillis: Date.now() + 12 * 60 * 60 * 1000,
    },
  };
}

export async function fetchCloudWorkspace(ctx: CloudUserContext): Promise<CloudSnapshot> {
  const { session, isAdmin } = ctx;
  const uid = session.userId;
  const orgId = session.organizationId;

  const departments: Department[] = [];
  const teams: Team[] = [];
  const employees: Employee[] = [];
  const tasks: Task[] = [];
  const reports: Report[] = [];
  const notifications: NotificationItem[] = [];
  const auditLogs: AuditLog[] = [];
  let seedInitialized = false;

  // Check sentinel (admin only)
  if (isAdmin) {
    try {
      const sentinelSnap = await getDoc(doc(db, 'meta', 'seed'));
      seedInitialized = sentinelSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'meta/seed');
    }
  }

  // Departments
  try {
    const deptQ = isAdmin
      ? query(collection(db, 'departments'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'departments'), where('organizationId', '==', orgId), limit(MAX_QUERY_LIMIT));
    const deptSnap = await getDocs(deptQ);
    deptSnap.forEach((d) => {
      const x = d.data();
      departments.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        name: String(x.name ?? ''),
        workDomain: String(x.workDomain ?? ''),
        location: String(x.location ?? ''),
        version: Number(x.version ?? 1),
        updatedAt: tsToMillis(x.updatedAt),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'departments');
  }

  // Teams
  try {
    const teamQ = isAdmin
      ? query(collection(db, 'teams'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'teams'), where('organizationId', '==', orgId), limit(MAX_QUERY_LIMIT));
    const teamSnap = await getDocs(teamQ);
    teamSnap.forEach((d) => {
      const x = d.data();
      teams.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        departmentId: String(x.departmentId ?? ''),
        name: String(x.name ?? ''),
        supervisorUserId: typeof x.supervisorUserId === 'string' ? x.supervisorUserId : null,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'teams');
  }

  // Employees (PII-protected)
  try {
    const empQ = isAdmin
      ? query(collection(db, 'employees'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'employees'), where('ownerId', '==', uid), limit(MAX_QUERY_LIMIT));
    const empSnap = await getDocs(empQ);
    empSnap.forEach((d) => {
      const x = d.data();
      employees.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        userId: typeof x.ownerId === 'string' ? x.ownerId : null,
        departmentId: String(x.departmentId ?? ''),
        teamId: typeof x.teamId === 'string' ? x.teamId : null,
        employeeCode: String(x.employeeCode ?? ''),
        fullName: String(x.fullName ?? ''),
        position: String(x.position ?? 'Staf'),
        phone: String(x.phone ?? ''),
        status: String(x.status ?? 'Aktif'),
        idType: String(x.idType ?? 'KTP'),
        idNumber: String(x.idNumber ?? ''),
        idPhotoPath: '',
        profilePhotoPath: '',
        address: String(x.address ?? ''),
        joinDate: String(x.joinDate ?? ''),
        taskRateRupiah: Number(x.taskRateRupiah ?? 0),
        bonusRupiah: Number(x.bonusRupiah ?? 0),
        deductionRupiah: Number(x.deductionRupiah ?? 0),
        payrollStatus: x.payrollStatus === 'Lunas' ? 'Lunas' : 'Belum',
        payrollNote: String(x.payrollNote ?? ''),
        lastPaidAt: typeof x.lastPaidAtMs === 'number' ? x.lastPaidAtMs : null,
        version: Number(x.version ?? 1),
        updatedAt: tsToMillis(x.updatedAt),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'employees');
  }

  // Tasks
  try {
    const taskQ = isAdmin
      ? query(collection(db, 'tasks'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'tasks'), where('ownerId', '==', uid), limit(MAX_QUERY_LIMIT));
    const taskSnap = await getDocs(taskQ);
    taskSnap.forEach((d) => {
      const x = d.data();
      const prio = x.priority === 'Tinggi' || x.priority === 'Sedang' ? x.priority : 'Normal';
      tasks.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        projectId: null,
        departmentId: String(x.departmentId ?? ''),
        title: String(x.title ?? ''),
        instruction: String(x.instruction ?? ''),
        workDomain: String(x.workDomain ?? ''),
        location: String(x.location ?? ''),
        status: String(x.status ?? TaskStatus.PENDING),
        priority: prio,
        progressPercent: Number(x.progressPercent ?? 0),
        dueAt: Number(x.dueAtMs ?? Date.now()),
        imagePath: null,
        imageFileName: typeof x.imageFileName === 'string' ? x.imageFileName : null,
        createdBy: String(x.createdBy ?? uid),
        version: Number(x.version ?? 1),
        updatedAt: tsToMillis(x.updatedAt),
        updatedBy: String(x.updatedBy ?? uid),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'tasks');
  }

  // Reports
  try {
    const repQ = isAdmin
      ? query(collection(db, 'reports'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'reports'), where('authorUserId', '==', uid), limit(MAX_QUERY_LIMIT));
    const repSnap = await getDocs(repQ);
    repSnap.forEach((d) => {
      const x = d.data();
      reports.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        reportNumber: String(x.reportNumber ?? d.id),
        templateId: null,
        taskId: typeof x.taskId === 'string' ? x.taskId : null,
        departmentId: String(x.departmentId ?? ''),
        teamId: null,
        authorUserId: String(x.authorUserId ?? uid),
        authorName: String(x.authorName ?? ''),
        method: String(x.method ?? 'FORM'),
        activitySummary: String(x.activitySummary ?? ''),
        outputQuantity: String(x.outputQuantity ?? ''),
        obstacleNote: String(x.obstacleNote ?? ''),
        extraNote: String(x.extraNote ?? ''),
        status: String(x.status ?? ReportStatus.SUBMITTED),
        syncStatus: SyncStatus.SYNCED,
        revisionNote: typeof x.revisionNote === 'string' ? x.revisionNote : null,
        version: Number(x.version ?? 1),
        createdAt: tsToMillis(x.createdAt),
        updatedAt: tsToMillis(x.updatedAt),
        updatedBy: String(x.updatedBy ?? uid),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }

  // Notifications
  try {
    const ntfQ = isAdmin
      ? query(collection(db, 'notifications'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'notifications'), where('targetUserId', '==', uid), limit(MAX_QUERY_LIMIT));
    const ntfSnap = await getDocs(ntfQ);
    ntfSnap.forEach((d) => {
      const x = d.data();
      notifications.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        targetUserId: typeof x.targetUserId === 'string' ? x.targetUserId : null,
        title: String(x.title ?? ''),
        message: String(x.message ?? ''),
        isRead: Boolean(x.isRead),
        createdAt: tsToMillis(x.createdAt),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }

  // Audit Logs
  try {
    const logQ = isAdmin
      ? query(collection(db, 'auditLogs'), limit(MAX_QUERY_LIMIT))
      : query(collection(db, 'auditLogs'), where('actorUserId', '==', uid), limit(MAX_QUERY_LIMIT));
    const logSnap = await getDocs(logQ);
    logSnap.forEach((d) => {
      const x = d.data();
      auditLogs.push({
        id: d.id,
        organizationId: String(x.organizationId ?? orgId),
        actorUserId: String(x.actorUserId ?? uid),
        actorName: String(x.actorName ?? ''),
        action: String(x.action ?? ''),
        targetType: String(x.targetType ?? ''),
        targetId: String(x.targetId ?? ''),
        detail: String(x.detail ?? ''),
        createdAt: tsToMillis(x.createdAt),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }

  return {
    departments,
    teams,
    employees,
    tasks: tasks.sort((a, b) => b.updatedAt - a.updatedAt),
    reports: reports.sort((a, b) => b.createdAt - a.createdAt),
    notifications: notifications.sort((a, b) => b.createdAt - a.createdAt),
    auditLogs: auditLogs.sort((a, b) => b.createdAt - a.createdAt),
    seedInitialized,
  };
}

/**
 * Explicit one-time cloud initialization (<= 10 documents total) guarded by meta/seed sentinel.
 * Only callable by verified Admin/Owner.
 */
export async function initializeCloudSeedData(ctx: CloudUserContext): Promise<{ seeded: boolean; count: number }> {
  const { session, isAdmin } = ctx;
  if (!isAdmin) return { seeded: false, count: 0 };

  const sentinelRef = doc(db, 'meta', 'seed');
  try {
    const existing = await getDoc(sentinelRef);
    if (existing.exists()) {
      return { seeded: false, count: 0 };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'meta/seed');
  }

  const uid = session.userId;
  const orgId = session.organizationId;
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const batch = writeBatch(db);

  // 1. Sentinel (1 doc)
  batch.set(sentinelRef, {
    initialized: true,
    initializedBy: uid,
    organizationId: orgId,
    createdAt: serverTimestamp(),
  });

  // 2. Departments (4 docs)
  const seedDepts = [
    { id: 'dept-prod', name: 'Produksi & Manufaktur', workDomain: WORK_DOMAIN_LABELS[WorkDomain.MANUFACTURING], location: 'Workshop Utama' },
    { id: 'dept-wh', name: 'Toko & Gudang', workDomain: WORK_DOMAIN_LABELS[WorkDomain.RETAIL_WAREHOUSE], location: 'Gudang Pusat' },
    { id: 'dept-field', name: 'Pekerjaan Lapangan', workDomain: WORK_DOMAIN_LABELS[WorkDomain.FIELD_WORK], location: 'Area Operasional' },
    { id: 'dept-admin', name: 'Administrasi', workDomain: WORK_DOMAIN_LABELS[WorkDomain.ADMINISTRATION], location: 'Kantor Pusat' },
  ];
  for (const d of seedDepts) {
    batch.set(doc(db, 'departments', d.id), {
      id: d.id,
      organizationId: orgId,
      name: clampStr(d.name, 100),
      workDomain: clampStr(d.workDomain, 80),
      location: clampStr(d.location, 120),
      createdBy: uid,
      version: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Teams (2 docs)
  const seedTeams = [
    { id: 'team-prod-a', departmentId: 'dept-prod', name: 'Tim Produksi A' },
    { id: 'team-wh-a', departmentId: 'dept-wh', name: 'Tim Logistik & Gudang' },
  ];
  for (const t of seedTeams) {
    batch.set(doc(db, 'teams', t.id), {
      id: t.id,
      organizationId: orgId,
      departmentId: t.departmentId,
      name: clampStr(t.name, 100),
      supervisorUserId: uid,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Sample Tasks (2 docs)
  batch.set(doc(db, 'tasks', 'tsk-cloud-1'), {
    id: 'tsk-cloud-1',
    organizationId: orgId,
    departmentId: 'dept-prod',
    ownerId: uid,
    title: 'Produksi & QC Batch #104',
    instruction: 'Selesaikan proses lini A, catat output unit baik/reject, dan lampirkan laporan.',
    workDomain: WORK_DOMAIN_LABELS[WorkDomain.MANUFACTURING],
    location: 'Workshop Utama',
    status: TaskStatus.IN_PROGRESS,
    priority: 'Tinggi',
    progressPercent: 50,
    dueAtMs: now + day,
    createdBy: uid,
    updatedBy: uid,
    version: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'tasks', 'tsk-cloud-2'), {
    id: 'tsk-cloud-2',
    organizationId: orgId,
    departmentId: 'dept-wh',
    ownerId: uid,
    title: 'Stock Opname Rak B1-B12',
    instruction: 'Hitung fisik stok barang dan cocokkan dengan kartu gudang sebelum penutupan shift.',
    workDomain: WORK_DOMAIN_LABELS[WorkDomain.RETAIL_WAREHOUSE],
    location: 'Gudang Pusat',
    status: TaskStatus.PENDING,
    priority: 'Sedang',
    progressPercent: 0,
    dueAtMs: now + 2 * day,
    createdBy: uid,
    updatedBy: uid,
    version: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 5. Audit Log (1 doc) — Total = 1 + 4 + 2 + 2 + 1 = 10 docs!
  const logId = sanitizeDocId(`aud-seed-${now}`);
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    organizationId: orgId,
    actorUserId: uid,
    actorName: clampStr(session.fullName, 120),
    action: 'CLOUD_SEED',
    targetType: 'ORGANIZATION',
    targetId: orgId,
    detail: 'Inisialisasi awal 4 divisi, 2 tim, dan 2 tugas contoh ke Firestore.',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch:seed');
  }
  return { seeded: true, count: 10 };
}

export async function pushTaskToCloud(task: Task, actorUid: string): Promise<void> {
  const id = sanitizeDocId(task.id);
  const path = `tasks/${id}`;
  const payload: Record<string, unknown> = {
    id,
    organizationId: sanitizeDocId(task.organizationId),
    departmentId: sanitizeDocId(task.departmentId || 'dept-prod'),
    ownerId: sanitizeDocId(task.createdBy || actorUid),
    title: clampStr(task.title, 160),
    instruction: clampStr(task.instruction, 2000),
    workDomain: clampStr(task.workDomain, 80),
    location: clampStr(task.location || 'Lokasi Utama', 120),
    status: task.status,
    priority: task.priority,
    progressPercent: Math.max(0, Math.min(100, Math.round(task.progressPercent))),
    dueAtMs: Math.max(0, Number(task.dueAt) || Date.now()),
    createdBy: sanitizeDocId(actorUid),
    updatedBy: sanitizeDocId(actorUid),
    version: Math.max(1, Math.round(task.version)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (task.imageFileName) {
    payload.imageFileName = clampStr(task.imageFileName, 160);
  }
  try {
    await setDoc(doc(db, 'tasks', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTaskProgressInCloud(
  taskId: string,
  status: string,
  progressPercent: number,
  version: number,
  actorUid: string
): Promise<void> {
  const id = sanitizeDocId(taskId);
  const path = `tasks/${id}`;
  try {
    await updateDoc(doc(db, 'tasks', id), {
      status,
      progressPercent: Math.max(0, Math.min(100, Math.round(progressPercent))),
      updatedBy: sanitizeDocId(actorUid),
      version: Math.max(1, Math.round(version)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pushEmployeeToCloud(employee: Employee, isUpdate: boolean, actorUid: string): Promise<void> {
  const id = sanitizeDocId(employee.id);
  const path = `employees/${id}`;
  const commonFields: Record<string, unknown> = {
    departmentId: sanitizeDocId(employee.departmentId),
    employeeCode: clampStr(employee.employeeCode, 40),
    fullName: clampStr(employee.fullName, 120),
    position: clampStr(employee.position, 80),
    status: clampStr(employee.status, 40),
    taskRateRupiah: Math.max(0, Math.min(100_000_000, employee.taskRateRupiah)),
    bonusRupiah: Math.max(0, Math.min(100_000_000, employee.bonusRupiah)),
    deductionRupiah: Math.max(0, Math.min(100_000_000, employee.deductionRupiah)),
    payrollStatus: employee.payrollStatus === 'Lunas' ? 'Lunas' : 'Belum',
    version: Math.max(1, Math.round(employee.version)),
    updatedAt: serverTimestamp(),
  };
  if (employee.userId) commonFields.ownerId = sanitizeDocId(employee.userId);
  if (employee.teamId) commonFields.teamId = sanitizeDocId(employee.teamId);
  if (employee.phone) commonFields.phone = clampStr(employee.phone, 40);
  if (employee.idType) commonFields.idType = clampStr(employee.idType, 20);
  if (employee.idNumber) commonFields.idNumber = clampStr(employee.idNumber, 64);
  if (employee.address) commonFields.address = clampStr(employee.address, 300);
  if (employee.joinDate) commonFields.joinDate = clampStr(employee.joinDate, 30);
  if (employee.payrollNote) commonFields.payrollNote = clampStr(employee.payrollNote, 300);
  if (typeof employee.lastPaidAt === 'number') commonFields.lastPaidAtMs = Math.max(0, employee.lastPaidAt);

  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'employees', id), commonFields);
    } else {
      await setDoc(doc(db, 'employees', id), {
        id,
        organizationId: sanitizeDocId(employee.organizationId),
        createdBy: sanitizeDocId(actorUid),
        createdAt: serverTimestamp(),
        ...commonFields,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function pushReportToCloud(
  report: Report,
  attachmentFileName: string | null | undefined,
  ocrQualityWarning: string | null | undefined,
  actorUid: string
): Promise<void> {
  const id = sanitizeDocId(report.id);
  const path = `reports/${id}`;
  const payload: Record<string, unknown> = {
    id,
    organizationId: sanitizeDocId(report.organizationId),
    reportNumber: clampStr(report.reportNumber, 64),
    departmentId: sanitizeDocId(report.departmentId || 'dept-prod'),
    authorUserId: sanitizeDocId(actorUid),
    authorName: clampStr(report.authorName, 120),
    method: report.method,
    activitySummary: clampStr(report.activitySummary, 2000),
    outputQuantity: clampStr(report.outputQuantity, 200),
    obstacleNote: clampStr(report.obstacleNote, 1000),
    extraNote: clampStr(report.extraNote, 1000),
    status: report.status === ReportStatus.DRAFT ? 'DRAFT' : 'SUBMITTED',
    version: Math.max(1, Math.round(report.version)),
    updatedBy: sanitizeDocId(actorUid),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (report.taskId) payload.taskId = sanitizeDocId(report.taskId);
  if (attachmentFileName) payload.attachmentFileName = clampStr(attachmentFileName, 160);
  if (ocrQualityWarning) payload.ocrQualityWarning = clampStr(ocrQualityWarning, 300);

  try {
    await setDoc(doc(db, 'reports', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function reviewReportInCloud(
  report: Report,
  decision: 'APPROVED' | 'REVISION_REQUIRED',
  note: string,
  reviewerUid: string,
  reviewerName: string,
  approvalId: string
): Promise<void> {
  const repId = sanitizeDocId(report.id);
  const aprId = sanitizeDocId(approvalId);
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', repId), {
    status: decision,
    revisionNote: decision === 'REVISION_REQUIRED' ? clampStr(note, 1000) : '',
    version: Math.max(1, Math.round(report.version + 1)),
    updatedBy: sanitizeDocId(reviewerUid),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'reports', repId, 'approvals', aprId), {
    id: aprId,
    reportId: repId,
    organizationId: sanitizeDocId(report.organizationId),
    reviewerUserId: sanitizeDocId(reviewerUid),
    reviewerName: clampStr(reviewerName, 120),
    decision,
    note: clampStr(note, 1000),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reports/${repId}`);
  }
}

export async function pushAuditLogToCloud(log: AuditLog, actorUid: string): Promise<void> {
  const id = sanitizeDocId(log.id);
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      organizationId: sanitizeDocId(log.organizationId),
      actorUserId: sanitizeDocId(actorUid),
      actorName: clampStr(log.actorName, 120),
      action: clampStr(log.action, 64),
      targetType: clampStr(log.targetType, 64),
      targetId: clampStr(log.targetId, 128),
      detail: clampStr(log.detail, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${id}`);
  }
}

export async function pushNotificationToCloud(
  item: NotificationItem,
  targetUid: string,
  actorUid: string
): Promise<void> {
  const id = sanitizeDocId(item.id);
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      organizationId: sanitizeDocId(item.organizationId),
      targetUserId: sanitizeDocId(targetUid),
      title: clampStr(item.title, 120),
      message: clampStr(item.message, 500),
      isRead: Boolean(item.isRead),
      createdBy: sanitizeDocId(actorUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationReadInCloud(id: string): Promise<void> {
  const cleanId = sanitizeDocId(id);
  try {
    await updateDoc(doc(db, 'notifications', cleanId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${cleanId}`);
  }
}
