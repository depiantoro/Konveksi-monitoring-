import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Filter,
  PlayCircle,
  Plus,
  QrCode,
  Wallet,
} from 'lucide-react';
import type { AppScreen } from '../components/AppShell';
import {
  BadgeTone,
  Panel,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  StatusLabel,
} from '../components/ui';
import {
  REPORT_METHOD_LABELS,
  REPORT_STATUS_LABELS,
  ReportMethod,
  ReportStatus,
  TASK_STATUS_LABELS,
  TaskStatus,
  USER_ROLE_META,
  UserRole,
} from '../core/enums';
import { formatShortDate } from '../core/idGenerator';
import { calculatePayroll, formatRupiah } from '../core/payrollCalculator';
import { useWorkflow } from '../core/store';

function taskTone(status: string): BadgeTone {
  if (status === TaskStatus.COMPLETED) return 'success';
  if (status === TaskStatus.OVERDUE) return 'danger';
  if (status === TaskStatus.IN_PROGRESS) return 'info';
  return 'warning';
}

export const RoleDashboardScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, session } = useWorkflow();
  const [selectedDeptId, setSelectedDeptId] = useState<string>('ALL');

  const isOwner = session?.role === UserRole.OWNER;
  const isAdminOrOwner = session?.role === UserRole.OWNER || session?.role === UserRole.ADMIN;

  const filteredTasks = useMemo(() => {
    if (!db || !session) return [];
    const roleScoped =
      session.role === UserRole.SUPERVISOR || session.role === UserRole.KARYAWAN
        ? db.tasks.filter((t) => !session.departmentId || t.departmentId === session.departmentId)
        : db.tasks;
    if (selectedDeptId === 'ALL') return roleScoped;
    return roleScoped.filter((t) => t.departmentId === selectedDeptId);
  }, [db, session, selectedDeptId]);

  const payrollStats = useMemo(() => {
    if (!db) return { total: 0, unpaid: 0 };
    const summaries = db.employees.map((e) => calculatePayroll(e, db.tasks, db.taskAssignments));
    return {
      total: summaries.reduce((acc, s) => acc + s.totalWageRupiah, 0),
      unpaid: db.employees.filter((e) => e.payrollStatus !== 'Lunas').length,
    };
  }, [db]);

  if (!db || !session) return null;

  const total = filteredTasks.length;
  const running = filteredTasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length;
  const done = filteredTasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const overdue = filteredTasks.filter((t) => t.status === TaskStatus.OVERDUE).length;
  const avgProgress =
    total === 0 ? 0 : Math.round(filteredTasks.reduce((s, t) => s + t.progressPercent, 0) / total);

  const pendingReports = db.reports.filter((r) => r.status === ReportStatus.SUBMITTED);
  const selectedDeptName =
    selectedDeptId === 'ALL'
      ? 'Semua Divisi'
      : db.departments.find((d) => d.id === selectedDeptId)?.name ?? 'Divisi';

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C80405] dark:text-[#FF4D4F]">
            {db.organization.name} · {USER_ROLE_META[session.role].label}
          </p>
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight mt-0.5">
            Halo, {session.fullName.split(' ')[0]}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdminOrOwner && (
            <label className="inline-flex items-center gap-2 h-[42px] px-3 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#141619] text-xs font-medium">
              <Filter className="w-3.5 h-3.5 text-[#6B7280]" />
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="bg-transparent focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL">Semua Divisi</option>
                {db.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {isAdminOrOwner ? (
            <PrimaryButton
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate({ name: 'TASK_CREATE' })}
            >
              Tambah Tugas
            </PrimaryButton>
          ) : (
            <PrimaryButton
              icon={<ClipboardList className="w-4 h-4" />}
              onClick={() => navigate({ name: 'REPORT_FORM' })}
            >
              Isi Laporan
            </PrimaryButton>
          )}
          <SecondaryButton
            icon={<QrCode className="w-4 h-4" />}
            onClick={() => navigate({ name: 'REPORT_OCR_SCAN' })}
          >
            Scan OCR
          </SecondaryButton>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Pekerjaan',
            value: total,
            icon: ClipboardList,
            color: 'text-[#111315] dark:text-[#F3F4F6]',
            bg: 'bg-[#ECEEF2] dark:bg-[#1F2227]',
          },
          {
            label: 'Berjalan',
            value: running,
            icon: PlayCircle,
            color: 'text-[#1D4ED8] dark:text-[#60A5FA]',
            bg: 'bg-[#DBEAFE] dark:bg-[#10203E]',
          },
          {
            label: 'Selesai',
            value: done,
            icon: CheckCircle2,
            color: 'text-[#15803D] dark:text-[#4ADE80]',
            bg: 'bg-[#DCFCE7] dark:bg-[#0D2918]',
          },
          {
            label: 'Terlambat',
            value: overdue,
            icon: AlertTriangle,
            color: 'text-[#C80405] dark:text-[#FF6B6B]',
            bg: 'bg-[#FEE2E2] dark:bg-[#3A0C0C]',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Panel key={kpi.label} className="p-5">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${kpi.bg}`}>
                <Icon className={`w-4.5 h-4.5 ${kpi.color}`} />
              </div>
              <p className="text-2xl lg:text-3xl font-bold font-mono tabular-nums">{kpi.value}</p>
              <p className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] mt-1">
                {kpi.label}
              </p>
            </Panel>
          );
        })}
      </div>

      {/* Operational Progress + Owner Payroll */}
      <div className={`grid gap-4 ${isOwner ? 'lg:grid-cols-3' : 'lg:grid-cols-1'}`}>
        <Panel className={`p-5 ${isOwner ? 'lg:col-span-2' : ''} flex flex-col justify-between`}>
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="text-base font-semibold">Progres Operasional</h3>
            <span className="text-lg font-bold font-mono tabular-nums text-[#C80405] dark:text-[#FF4D4F]">
              {avgProgress}%
            </span>
          </div>
          <ProgressBar percent={avgProgress} heightClass="h-2.5" />
          <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-3">
            Filter aktif: {selectedDeptName} · {pendingReports.length} laporan menunggu pemeriksaan
          </p>
        </Panel>

        {isOwner && (
          <Panel className="p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                Total Upah Semua Karyawan
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                {formatRupiah(payrollStats.total)}
              </p>
              <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-1">
                {payrollStats.unpaid} karyawan belum lunas · hitung otomatis dari tugas selesai
              </p>
            </div>
            <SecondaryButton
              icon={<Wallet className="w-4 h-4" />}
              onClick={() => navigate({ name: 'PAYROLL' })}
              className="w-full"
            >
              Cek Upah Semua Karyawan
            </SecondaryButton>
          </Panel>
        )}
      </div>

      {/* Division Summary for Owner/Admin */}
      {isAdminOrOwner && (
        <section className="space-y-3">
          <h3 className="text-base font-semibold">Ringkasan Divisi</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {db.departments.map((dept) => {
              const deptTasks = db.tasks.filter((t) => t.departmentId === dept.id);
              const avg =
                deptTasks.length > 0
                  ? Math.round(
                      deptTasks.reduce((s, t) => s + t.progressPercent, 0) / deptTasks.length
                    )
                  : 0;
              return (
                <Panel key={dept.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold leading-snug">{dept.name}</p>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[#C80405] dark:text-[#FF4D4F]">
                      {avg}%
                    </span>
                  </div>
                  <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    {deptTasks.length} tugas · {dept.location}
                  </p>
                  <ProgressBar percent={avg} heightClass="h-1.5" />
                </Panel>
              );
            })}
          </div>
        </section>
      )}

      {/* Priority Tasks & Pending Reports */}
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold">
              {session.role === UserRole.KARYAWAN ? 'Tugas Saya' : 'Pekerjaan Prioritas'}
            </h3>
            <button
              type="button"
              onClick={() => navigate({ name: 'TASK_LIST' })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C80405] dark:text-[#FF4D4F] hover:underline cursor-pointer"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
            {filteredTasks.slice(0, 4).map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => navigate({ name: 'TASK_DETAIL', taskId: task.id })}
                className="w-full p-4 text-left hover:bg-[#F9FAFB] dark:hover:bg-[#191C21] transition-colors cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF] truncate">
                    {task.workDomain} · {task.location}
                  </span>
                  <StatusLabel
                    label={TASK_STATUS_LABELS[task.status as TaskStatus] ?? task.status}
                    tone={taskTone(task.status)}
                  />
                </div>
                <p className="text-sm font-semibold">{task.title}</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <ProgressBar percent={task.progressPercent} heightClass="h-1.5" />
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#4B5563] dark:text-[#9CA3AF] shrink-0">
                    {task.progressPercent}% · Tenggat {formatShortDate(task.dueAt)}
                  </span>
                </div>
              </button>
            ))}
          </Panel>
        </section>

        <div className="space-y-6">
          {session.role !== UserRole.KARYAWAN && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Menunggu Validasi</h3>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'REPORT_LIST' })}
                  className="text-xs font-semibold text-[#C80405] dark:text-[#FF4D4F] hover:underline cursor-pointer"
                >
                  Laporan
                </button>
              </div>
              <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
                {pendingReports.length === 0 ? (
                  <p className="p-4 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
                    Semua laporan sudah diperiksa.
                  </p>
                ) : (
                  pendingReports.slice(0, 3).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => navigate({ name: 'REPORT_DETAIL', reportId: r.id })}
                      className="w-full p-4 text-left hover:bg-[#F9FAFB] dark:hover:bg-[#191C21] transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-[#C80405] dark:text-[#FF4D4F]">
                          {r.reportNumber}
                        </span>
                        <StatusLabel
                          label={REPORT_STATUS_LABELS[r.status as ReportStatus] ?? r.status}
                          tone="warning"
                        />
                      </div>
                      <p className="text-sm font-semibold line-clamp-2">{r.activitySummary}</p>
                      <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                        {r.authorName} · {REPORT_METHOD_LABELS[r.method as ReportMethod] ?? r.method}
                      </p>
                    </button>
                  ))
                )}
              </Panel>
            </section>
          )}

          {isOwner && db.auditLogs.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Aktivitas Terbaru</h3>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'AUDIT_LOG' })}
                  className="text-xs font-semibold text-[#C80405] dark:text-[#FF4D4F] hover:underline cursor-pointer"
                >
                  Semua log
                </button>
              </div>
              <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
                {db.auditLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="p-3.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-semibold text-[#374151] dark:text-[#D1D5DB]">
                        {log.action}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                        {formatShortDate(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">{log.detail}</p>
                  </div>
                ))}
              </Panel>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
