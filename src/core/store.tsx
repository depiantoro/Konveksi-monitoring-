import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ReportMethod, ReportStatus, SyncStatus, TaskStatus } from './enums';
import { generateReportNumber, generateUuid, idempotencyKey } from './idGenerator';
import type { ActiveSession, Employee, Report, Task, WorkflowDbState } from './models';
import { verifyPassword } from './passwordHasher';
import { hasPermission, Permission } from './permissionEngine';
import { createSeedDatabase } from './seedData';

const DB_STORAGE_KEY = 'workflow_ops_db_v1';
const SESSION_STORAGE_KEY = 'workflow_session_v1';
const DARK_MODE_STORAGE_KEY = 'workflow_dark_mode_v1';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface WorkflowResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

interface WorkflowContextValue {
  ready: boolean;
  db: WorkflowDbState | null;
  session: ActiveSession | null;
  darkMode: boolean;
  setDarkMode: (enabled: boolean) => void;
  login: (email: string, password: string) => Promise<WorkflowResult<ActiveSession>>;
  logout: () => void;
  createTask: (input: {
    title: string;
    instruction: string;
    departmentId: string;
    workDomain: string;
    location: string;
    priority: 'Normal' | 'Sedang' | 'Tinggi';
    dueAt: number;
    imagePath: string | null;
    imageFileName: string | null;
  }) => WorkflowResult<Task>;
  updateTaskImage: (taskId: string, imagePath: string | null, imageFileName: string | null) => WorkflowResult;
  assignTask: (taskId: string, employeeId: string, teamId: string | null) => WorkflowResult;
  addChecklist: (taskId: string, title: string) => void;
  toggleChecklist: (checklistId: string, taskId: string, isDone: boolean) => void;
  saveEmployee: (input: {
    existing: Employee | null;
    employeeCode: string;
    fullName: string;
    position: string;
    departmentId: string;
    phone: string;
    status: string;
    idType: string;
    idNumber: string;
    idPhotoPath: string;
    profilePhotoPath: string;
    address: string;
    joinDate: string;
    taskRateRupiah: number;
  }) => WorkflowResult<Employee>;
  updateEmployeePayroll: (input: {
    employeeId: string;
    employeeName: string;
    taskRateRupiah: number;
    bonusRupiah: number;
    deductionRupiah: number;
    payrollStatus: 'Belum' | 'Lunas';
    payrollNote: string;
  }) => WorkflowResult;
  submitReport: (input: {
    departmentId: string;
    taskId: string | null;
    method: ReportMethod;
    activitySummary: string;
    outputQuantity: string;
    obstacleNote: string;
    extraNote: string;
    attachmentLocalPath?: string | null;
    attachmentFileName?: string | null;
    ocrRawText?: string | null;
    ocrQualityWarning?: string | null;
  }) => WorkflowResult<Report>;
  reviewReport: (reportId: string, approve: boolean, note: string) => WorkflowResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  exportLocalBackup: () => WorkflowResult<string>;
  triggerManualSync: () => WorkflowResult<string>;
}

const WorkflowContext = createContext<WorkflowContextValue | null>(null);

function loadSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSession;
    if (!parsed.userId || !parsed.organizationId || Date.now() >= parsed.expiresAtMillis) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const WorkflowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [db, setDb] = useState<WorkflowDbState | null>(null);
  const [session, setSession] = useState<ActiveSession | null>(() => loadSession());
  const [darkMode, setDarkModeState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(DARK_MODE_STORAGE_KEY, String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = localStorage.getItem(DB_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as WorkflowDbState;
          if (!cancelled) {
            setDb(parsed);
            setReady(true);
            return;
          }
        }
      } catch {
        // fallback to seed
      }
      const seeded = await createSeedDatabase();
      if (!cancelled) {
        setDb(seeded);
        try {
          localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
        } catch {
          // ignore quota error
        }
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistDb = useCallback((updater: (prev: WorkflowDbState) => WorkflowDbState) => {
    setDb((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      try {
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota error
      }
      return next;
    });
  }, []);

  const setDarkMode = useCallback((enabled: boolean) => {
    setDarkModeState(enabled);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<WorkflowResult<ActiveSession>> => {
      if (!db) return { ok: false, error: 'Database lokal belum siap.' };
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
      }
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!user || !user.isActive) {
        return { ok: false, error: 'Email atau kata sandi tidak sesuai.' };
      }
      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        return { ok: false, error: 'Email atau kata sandi tidak sesuai.' };
      }
      const nextSession: ActiveSession = {
        userId: user.id,
        organizationId: user.organizationId,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId,
        expiresAtMillis: Date.now() + SESSION_TTL_MS,
      };
      setSession(nextSession);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
      persistDb((prev) => ({
        ...prev,
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: user.organizationId,
            actorUserId: user.id,
            actorName: user.fullName,
            action: 'LOGIN',
            targetType: 'USER',
            targetId: user.id,
            detail: `Masuk sebagai ${user.role}`,
            createdAt: Date.now(),
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: nextSession };
    },
    [db, persistDb]
  );

  const logout = useCallback(() => {
    if (session) {
      persistDb((prev) => ({
        ...prev,
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: 'LOGOUT',
            targetType: 'USER',
            targetId: session.userId,
            detail: 'Sesi ditutup oleh pengguna.',
            createdAt: Date.now(),
          },
          ...prev.auditLogs,
        ],
      }));
    }
    setSession(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }, [session, persistDb]);

  const createTask: WorkflowContextValue['createTask'] = useCallback(
    (input) => {
      if (!session || !db) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!hasPermission(session.role, Permission.CREATE_TASK)) {
        return { ok: false, error: 'Anda tidak memiliki izin membuat pekerjaan.' };
      }
      if (input.imagePath && !hasPermission(session.role, Permission.ADD_TASK_IMAGE)) {
        return { ok: false, error: 'Hanya Owner yang dapat menambahkan gambar pada tugas.' };
      }
      if (!input.title.trim()) {
        return { ok: false, error: 'Judul pekerjaan wajib diisi.' };
      }
      const now = Date.now();
      const task: Task = {
        id: generateUuid(),
        organizationId: session.organizationId,
        projectId: null,
        departmentId: input.departmentId || db.departments[0]?.id || '',
        title: input.title.trim(),
        instruction: input.instruction.trim(),
        workDomain: input.workDomain,
        location: input.location.trim() || 'Lokasi Utama',
        status: TaskStatus.PENDING,
        priority: input.priority,
        progressPercent: 0,
        dueAt: input.dueAt,
        imagePath: input.imagePath || null,
        imageFileName: input.imageFileName || null,
        createdBy: session.userId,
        version: 1,
        updatedAt: now,
        updatedBy: session.userId,
      };
      persistDb((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        syncQueue: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            entityType: 'TASK',
            entityId: task.id,
            operation: 'CREATE',
            payloadVersion: task.version,
            idempotencyKey: idempotencyKey('TASK', task.id, task.version),
            status: SyncStatus.PENDING,
            retryCount: 0,
            lastError: null,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.syncQueue,
        ],
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: 'CREATE_TASK',
            targetType: 'TASK',
            targetId: task.id,
            detail: `Membuat pekerjaan: ${task.title}`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: task };
    },
    [session, db, persistDb]
  );

  const updateTaskImage: WorkflowContextValue['updateTaskImage'] = useCallback(
    (taskId, imagePath, imageFileName) => {
      if (!session) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!hasPermission(session.role, Permission.ADD_TASK_IMAGE)) {
        return { ok: false, error: 'Hanya Owner yang dapat menambahkan atau mengubah gambar tugas.' };
      }
      const now = Date.now();
      persistDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                imagePath: imagePath || null,
                imageFileName: imageFileName || null,
                updatedAt: now,
                updatedBy: session.userId,
                version: t.version + 1,
              }
            : t
        ),
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: imagePath ? 'SET_TASK_IMAGE' : 'REMOVE_TASK_IMAGE',
            targetType: 'TASK',
            targetId: taskId,
            detail: imagePath ? 'Menambahkan gambar instruksi tugas' : 'Menghapus gambar instruksi tugas',
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true };
    },
    [session, persistDb]
  );

  const assignTask: WorkflowContextValue['assignTask'] = useCallback(
    (taskId, employeeId, teamId) => {
      if (!session) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!hasPermission(session.role, Permission.ASSIGN_TASK)) {
        return { ok: false, error: 'Anda tidak memiliki izin membagikan tugas.' };
      }
      const now = Date.now();
      persistDb((prev) => {
        const exists = prev.taskAssignments.some(
          (a) => a.taskId === taskId && a.employeeId === employeeId
        );
        if (exists) return prev;
        const empName = prev.employees.find((e) => e.id === employeeId)?.fullName ?? employeeId;
        return {
          ...prev,
          taskAssignments: [
            ...prev.taskAssignments,
            {
              id: generateUuid(),
              organizationId: session.organizationId,
              taskId,
              employeeId,
              teamId,
              assignedBy: session.userId,
              assignedAt: now,
            },
          ],
          auditLogs: [
            {
              id: generateUuid(),
              organizationId: session.organizationId,
              actorUserId: session.userId,
              actorName: session.fullName,
              action: 'ASSIGN_TASK',
              targetType: 'TASK',
              targetId: taskId,
              detail: `Menugaskan karyawan ${empName}`,
              createdAt: now,
            },
            ...prev.auditLogs,
          ],
        };
      });
      return { ok: true };
    },
    [session, persistDb]
  );

  const addChecklist = useCallback(
    (taskId: string, title: string) => {
      if (!session || !title.trim()) return;
      const now = Date.now();
      persistDb((prev) => {
        const existing = prev.taskChecklists.filter((c) => c.taskId === taskId);
        const nextChecklists = [
          ...prev.taskChecklists,
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            taskId,
            title: title.trim(),
            isDone: false,
            sortOrder: existing.length + 1,
            updatedAt: now,
          },
        ];
        const taskItems = nextChecklists.filter((c) => c.taskId === taskId);
        const doneCount = taskItems.filter((c) => c.isDone).length;
        const pct = Math.round((doneCount * 100) / taskItems.length);
        const status =
          pct >= 100 ? TaskStatus.COMPLETED : pct > 0 ? TaskStatus.IN_PROGRESS : TaskStatus.PENDING;
        return {
          ...prev,
          taskChecklists: nextChecklists,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, progressPercent: pct, status, updatedAt: now, updatedBy: session.userId } : t
          ),
        };
      });
    },
    [session, persistDb]
  );

  const toggleChecklist = useCallback(
    (checklistId: string, taskId: string, isDone: boolean) => {
      if (!session) return;
      const now = Date.now();
      persistDb((prev) => {
        const nextChecklists = prev.taskChecklists.map((c) =>
          c.id === checklistId ? { ...c, isDone, updatedAt: now } : c
        );
        const taskItems = nextChecklists.filter((c) => c.taskId === taskId);
        const doneCount = taskItems.filter((c) => c.isDone).length;
        const pct = taskItems.length > 0 ? Math.round((doneCount * 100) / taskItems.length) : 0;
        const status =
          pct >= 100 ? TaskStatus.COMPLETED : pct > 0 ? TaskStatus.IN_PROGRESS : TaskStatus.PENDING;
        return {
          ...prev,
          taskChecklists: nextChecklists,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, progressPercent: pct, status, updatedAt: now, updatedBy: session.userId } : t
          ),
        };
      });
    },
    [session, persistDb]
  );

  const saveEmployee: WorkflowContextValue['saveEmployee'] = useCallback(
    (input) => {
      if (!session) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!hasPermission(session.role, Permission.MANAGE_USERS)) {
        return { ok: false, error: 'Anda tidak memiliki izin mengelola data karyawan.' };
      }
      if (!input.fullName.trim()) return { ok: false, error: 'Nama lengkap karyawan wajib diisi.' };
      if (!input.employeeCode.trim()) return { ok: false, error: 'Kode karyawan wajib diisi.' };
      if (!input.departmentId) return { ok: false, error: 'Divisi karyawan wajib dipilih.' };

      const now = Date.now();
      const entity: Employee = {
        id: input.existing?.id ?? generateUuid(),
        organizationId: session.organizationId,
        userId: input.existing?.userId ?? null,
        departmentId: input.departmentId,
        teamId: input.existing?.teamId ?? null,
        employeeCode: input.employeeCode.trim(),
        fullName: input.fullName.trim(),
        position: input.position.trim() || 'Staf',
        phone: input.phone.trim(),
        status: input.status || 'Aktif',
        idType: input.idType || 'KTP',
        idNumber: input.idNumber.trim(),
        idPhotoPath: input.idPhotoPath.trim(),
        profilePhotoPath: input.profilePhotoPath.trim(),
        address: input.address.trim(),
        joinDate: input.joinDate.trim(),
        taskRateRupiah: Math.max(0, input.taskRateRupiah),
        bonusRupiah: input.existing?.bonusRupiah ?? 0,
        deductionRupiah: input.existing?.deductionRupiah ?? 0,
        payrollStatus: input.existing?.payrollStatus ?? 'Belum',
        payrollNote: input.existing?.payrollNote ?? '',
        lastPaidAt: input.existing?.lastPaidAt ?? null,
        version: (input.existing?.version ?? 0) + 1,
        updatedAt: now,
      };

      persistDb((prev) => ({
        ...prev,
        employees: input.existing
          ? prev.employees.map((e) => (e.id === entity.id ? entity : e))
          : [...prev.employees, entity],
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: input.existing ? 'UPDATE_EMPLOYEE' : 'CREATE_EMPLOYEE',
            targetType: 'EMPLOYEE',
            targetId: entity.id,
            detail: `${input.existing ? 'Memperbarui' : 'Menambah'} data karyawan: ${entity.fullName} (${entity.employeeCode})`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: entity };
    },
    [session, persistDb]
  );

  const updateEmployeePayroll: WorkflowContextValue['updateEmployeePayroll'] = useCallback(
    (input) => {
      if (!session) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!hasPermission(session.role, Permission.MANAGE_PAYROLL)) {
        return { ok: false, error: 'Hanya Owner yang dapat mengelola upah karyawan.' };
      }
      const now = Date.now();
      const status: 'Belum' | 'Lunas' = input.payrollStatus === 'Lunas' ? 'Lunas' : 'Belum';
      persistDb((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === input.employeeId
            ? {
                ...e,
                taskRateRupiah: Math.max(0, input.taskRateRupiah),
                bonusRupiah: Math.max(0, input.bonusRupiah),
                deductionRupiah: Math.max(0, input.deductionRupiah),
                payrollStatus: status,
                payrollNote: input.payrollNote.trim(),
                lastPaidAt: status === 'Lunas' ? now : null,
                updatedAt: now,
                version: e.version + 1,
              }
            : e
        ),
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: 'UPDATE_PAYROLL',
            targetType: 'EMPLOYEE',
            targetId: input.employeeId,
            detail: `Memperbarui upah ${input.employeeName} (status: ${status})`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true };
    },
    [session, persistDb]
  );

  const submitReport: WorkflowContextValue['submitReport'] = useCallback(
    (input) => {
      if (!session || !db) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!input.activitySummary.trim()) {
        return { ok: false, error: 'Aktivitas pekerjaan wajib diisi.' };
      }
      const now = Date.now();
      const reportId = generateUuid();
      const report: Report = {
        id: reportId,
        organizationId: session.organizationId,
        reportNumber: generateReportNumber(),
        templateId: null,
        taskId: input.taskId,
        departmentId: input.departmentId || db.departments[0]?.id || '',
        teamId: null,
        authorUserId: session.userId,
        authorName: session.fullName,
        method: input.method,
        activitySummary: input.activitySummary.trim(),
        outputQuantity: input.outputQuantity.trim(),
        obstacleNote: input.obstacleNote.trim(),
        extraNote: input.extraNote.trim(),
        // Reports always enter SUBMITTED (never auto-APPROVED even when OCR succeeds).
        status: ReportStatus.SUBMITTED,
        syncStatus: SyncStatus.PENDING,
        revisionNote: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        updatedBy: session.userId,
      };
      const methodLabel =
        input.method === ReportMethod.OCR ? 'OCR' : input.method === ReportMethod.PHOTO ? 'Foto' : 'Formulir';

      persistDb((prev) => ({
        ...prev,
        reports: [report, ...prev.reports],
        reportAttachments:
          input.attachmentLocalPath && input.attachmentFileName
            ? [
                {
                  id: generateUuid(),
                  organizationId: session.organizationId,
                  reportId,
                  fileName: input.attachmentFileName,
                  localPath: input.attachmentLocalPath,
                  mimeType: 'image/jpeg',
                  isEvidenceLocked: true,
                  createdAt: now,
                },
                ...prev.reportAttachments,
              ]
            : prev.reportAttachments,
        ocrResults: input.ocrRawText
          ? [
              {
                id: generateUuid(),
                organizationId: session.organizationId,
                reportId,
                imagePath: input.attachmentLocalPath ?? '',
                rawText: input.ocrRawText,
                mappedJson: JSON.stringify({
                  activity: report.activitySummary,
                  quantity: report.outputQuantity,
                }),
                qualityWarning: input.ocrQualityWarning ?? null,
                isReviewedByUser: true,
                createdAt: now,
              },
              ...prev.ocrResults,
            ]
          : prev.ocrResults,
        syncQueue: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            entityType: 'REPORT',
            entityId: report.id,
            operation: 'CREATE',
            payloadVersion: report.version,
            idempotencyKey: idempotencyKey('REPORT', report.id, report.version),
            status: SyncStatus.PENDING,
            retryCount: 0,
            lastError: null,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.syncQueue,
        ],
        notifications: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            targetUserId: null,
            title: `Laporan Baru (${methodLabel})`,
            message: `${report.reportNumber} dikirim oleh ${session.fullName} dan menunggu pemeriksaan.`,
            isRead: false,
            createdAt: now,
          },
          ...prev.notifications,
        ],
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: 'SUBMIT_REPORT',
            targetType: 'REPORT',
            targetId: report.id,
            detail: `Mengirim ${report.reportNumber} via ${methodLabel}`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: report };
    },
    [session, db, persistDb]
  );

  const reviewReport: WorkflowContextValue['reviewReport'] = useCallback(
    (reportId, approve, note) => {
      if (!session || !db) return { ok: false, error: 'Sesi tidak aktif.' };
      if (!hasPermission(session.role, Permission.VALIDATE_REPORT)) {
        return { ok: false, error: 'Anda tidak memiliki izin memvalidasi laporan.' };
      }
      const report = db.reports.find((r) => r.id === reportId);
      if (!report) return { ok: false, error: 'Laporan tidak ditemukan.' };
      if (report.status === ReportStatus.APPROVED) {
        return { ok: false, error: 'Laporan yang sudah disetujui terkunci permanen.' };
      }
      if (!approve && !note.trim()) {
        return { ok: false, error: 'Catatan revisi wajib diisi jika laporan dikembalikan.' };
      }
      const now = Date.now();
      const newStatus = approve ? ReportStatus.APPROVED : ReportStatus.REVISION_REQUIRED;
      persistDb((prev) => ({
        ...prev,
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: newStatus,
                revisionNote: approve ? null : note.trim(),
                version: r.version + 1,
                syncStatus: SyncStatus.PENDING,
                updatedAt: now,
                updatedBy: session.userId,
              }
            : r
        ),
        approvals: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            reportId,
            reviewerUserId: session.userId,
            reviewerName: session.fullName,
            decision: newStatus,
            note: note.trim(),
            reviewedAt: now,
          },
          ...prev.approvals,
        ],
        syncQueue: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            entityType: 'REPORT',
            entityId: reportId,
            operation: 'APPROVE',
            payloadVersion: report.version + 1,
            idempotencyKey: idempotencyKey('REPORT', reportId, report.version + 1),
            status: SyncStatus.PENDING,
            retryCount: 0,
            lastError: null,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.syncQueue,
        ],
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: approve ? 'APPROVE_REPORT' : 'REQUEST_REVISION',
            targetType: 'REPORT',
            targetId: reportId,
            detail: `${report.reportNumber}: ${approve ? 'Disetujui' : 'Perlu Revisi'} (${note.trim() || 'tanpa catatan'})`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true };
    },
    [session, db, persistDb]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      persistDb((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      }));
    },
    [persistDb]
  );

  const markAllNotificationsRead = useCallback(() => {
    persistDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
    }));
  }, [persistDb]);

  const exportLocalBackup: WorkflowContextValue['exportLocalBackup'] = useCallback(() => {
    if (!session || !db) return { ok: false, error: 'Data belum siap.' };
    try {
      const now = Date.now();
      const fileName = `saputra_backup_${now}.json`;
      // Never export password hashes
      const snapshot = {
        schemaVersion: 1,
        exportedAtMillis: now,
        organizationId: db.organization.id,
        organizationName: db.organization.name,
        departments: db.departments.map(({ id, name, workDomain, location }) => ({
          id,
          name,
          workDomain,
          location,
        })),
        tasks: db.tasks.map(({ id, departmentId, title, status, progressPercent, version }) => ({
          id,
          departmentId,
          title,
          status,
          progressPercent,
          version,
        })),
        reports: db.reports.map(({ id, reportNumber, method, activitySummary, status, version }) => ({
          id,
          reportNumber,
          method,
          activitySummary,
          status,
          version,
        })),
      };
      const jsonStr = JSON.stringify(snapshot, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      persistDb((prev) => ({
        ...prev,
        backups: [{ fileName, createdAt: now, byteSize: jsonStr.length }, ...prev.backups],
        auditLogs: [
          {
            id: generateUuid(),
            organizationId: session.organizationId,
            actorUserId: session.userId,
            actorName: session.fullName,
            action: 'EXPORT_BACKUP',
            targetType: 'BACKUP',
            targetId: fileName,
            detail: `Backup lokal JSON disimpan (${jsonStr.length} bytes).`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: fileName };
    } catch {
      return { ok: false, error: 'Gagal mengekspor backup lokal.' };
    }
  }, [session, db, persistDb]);

  const triggerManualSync: WorkflowContextValue['triggerManualSync'] = useCallback(() => {
    if (!db) return { ok: false, error: 'Database belum siap.' };
    const now = Date.now();
    const pendingCount = db.syncQueue.filter((q) => q.status === SyncStatus.PENDING).length;
    if (pendingCount === 0) {
      return { ok: true, data: 'Tidak ada antrean menunggu sinkronisasi.' };
    }
    // Honest offline-first behavior: without a configured backend server URL,
    // items stay safely queued as PENDING rather than falsely claiming synced.
    persistDb((prev) => ({
      ...prev,
      syncQueue: prev.syncQueue.map((item) =>
        item.status === SyncStatus.PENDING
          ? {
              ...item,
              retryCount: item.retryCount + 1,
              lastError: 'Mode lokal offline-first aktif. Hubungkan server backend untuk sinkronisasi cloud.',
              updatedAt: now,
            }
          : item
      ),
    }));
    return {
      ok: true,
      data: `${pendingCount} item tetap tersimpan aman di antrean lokal (menunggu server sinkronisasi).`,
    };
  }, [db, persistDb]);

  return (
    <WorkflowContext.Provider
      value={{
        ready,
        db,
        session,
        darkMode,
        setDarkMode,
        login,
        logout,
        createTask,
        updateTaskImage,
        assignTask,
        addChecklist,
        toggleChecklist,
        saveEmployee,
        updateEmployeePayroll,
        submitReport,
        reviewReport,
        markNotificationRead,
        markAllNotificationsRead,
        exportLocalBackup,
        triggerManualSync,
      }}
    >
      {children}
    </WorkflowContext.Provider>
  );
};

export function useWorkflow() {
  const ctx = useContext(WorkflowContext);
  if (!ctx) throw new Error('useWorkflow must be used inside WorkflowProvider');
  return ctx;
}
