import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CloudCog,
  Download,
  History,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { AppScreen } from '../components/AppShell';
import {
  BadgeTone,
  EmptyState,
  FieldNote,
  Panel,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  StatusLabel,
} from '../components/ui';
import { PWAInstallButton } from '../components/PWAControls';
import {
  ReportStatus,
  SYNC_STATUS_LABELS,
  SyncStatus,
  TaskStatus,
  USER_ROLE_META,
} from '../core/enums';
import { computeOperationalForecast } from '../core/forecastEngine';
import { formatDateTime } from '../core/idGenerator';
import { hasPermission, Permission } from '../core/permissionEngine';
import { useWorkflow } from '../core/store';

// ANALYTIC-01 (+ local baseline AI Forecast from Master Plan v2.0)
export const AnalyticsScreen: React.FC = () => {
  const { db } = useWorkflow();

  const forecast = useMemo(() => {
    if (!db) return null;
    return computeOperationalForecast(
      db.tasks,
      db.reports,
      db.departments,
      db.employees,
      db.taskAssignments
    );
  }, [db]);

  if (!db || !forecast) return null;

  const completionRate =
    db.tasks.length === 0
      ? 0
      : Math.round(
          (db.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length / db.tasks.length) * 100
        );
  const approvedRate =
    db.reports.length === 0
      ? 0
      : Math.round(
          (db.reports.filter((r) => r.status === ReportStatus.APPROVED).length /
            db.reports.length) *
            100
        );

  const riskTone: BadgeTone =
    forecast.overallDelayRisk === 'Tinggi'
      ? 'danger'
      : forecast.overallDelayRisk === 'Sedang'
        ? 'warning'
        : 'success';

  return (
    <div className="space-y-6">
      <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
        Ringkasan lokal seluruh data operasional tersimpan di perangkat beserta proyeksi baseline.
      </p>

      <div className="grid md:grid-cols-2 gap-4">
        <Panel className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Tingkat Penyelesaian Pekerjaan</h3>
            <span className="text-lg font-bold font-mono tabular-nums">{completionRate}%</span>
          </div>
          <ProgressBar percent={completionRate} tone="success" heightClass="h-2.5" />
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
            {db.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length} dari {db.tasks.length} tugas selesai
          </p>
        </Panel>

        <Panel className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Tingkat Persetujuan Laporan</h3>
            <span className="text-lg font-bold font-mono tabular-nums">{approvedRate}%</span>
          </div>
          <ProgressBar percent={approvedRate} tone="info" heightClass="h-2.5" />
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
            {db.reports.filter((r) => r.status === ReportStatus.APPROVED).length} dari {db.reports.length} laporan disetujui
          </p>
        </Panel>
      </div>

      {/* Forecast Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold">Proyeksi Operasional (Baseline Lokal)</h3>
          <StatusLabel
            label={`Risiko Keterlambatan: ${forecast.overallDelayRisk}`}
            tone={riskTone}
          />
        </div>

        <Panel className="p-5 space-y-4">
          <div className="grid sm:grid-cols-3 gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#262A31]">
            <div>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Estimasi Penyelesaian</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
                {forecast.estimatedCompletionDays} hari
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Proyeksi Beban Mingguan</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
                {forecast.projectedWeeklyTasks} tugas
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Kualitas Data Histori</p>
              <p className="text-lg font-bold mt-1">{forecast.dataQualityLabel}</p>
            </div>
          </div>
          <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">{forecast.confidenceNote}</p>
        </Panel>
      </section>

      {/* Performance per Division */}
      <section className="space-y-3">
        <h3 className="text-lg font-bold">Kinerja &amp; Estimasi per Divisi</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {forecast.divisions.map((d) => {
            const dTone: BadgeTone =
              d.delayRisk === 'Tinggi' ? 'danger' : d.delayRisk === 'Sedang' ? 'warning' : 'success';
            return (
              <Panel key={d.departmentId} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold">{d.departmentName}</h4>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{d.confidenceLabel}</p>
                  </div>
                  <StatusLabel label={`Risiko ${d.delayRisk}`} tone={dTone} />
                </div>
                <ProgressBar percent={d.avgProgress} heightClass="h-2" />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
                  <span>Progres {d.avgProgress}%</span>
                  <span>Aktif {d.activeTasks}</span>
                  <span>Terlambat {d.overdueTasks}</span>
                  <span>Estimasi {d.estimatedDaysToClear} hari</span>
                  <span>
                    Staf {d.currentHeadcount}/{d.recommendedHeadcount}
                  </span>
                </div>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">{d.note}</p>
              </Panel>
            );
          })}
        </div>
      </section>
    </div>
  );
};

// NOTIF-01
export const NotificationsScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, markNotificationRead, markAllNotificationsRead } = useWorkflow();
  if (!db) return null;
  const unread = db.notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate({ name: 'DASHBOARD' })}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>
        {unread > 0 && (
          <SecondaryButton onClick={markAllNotificationsRead}>Tandai Semua Dibaca</SecondaryButton>
        )}
      </div>

      {db.notifications.length === 0 ? (
        <Panel>
          <EmptyState title="Tidak ada notifikasi" description="Semua pembaruan telah dibaca." />
        </Panel>
      ) : (
        <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
          {db.notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => markNotificationRead(n.id)}
              className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1 ${
                n.isRead
                  ? 'opacity-75 hover:opacity-100'
                  : 'bg-[#FEF2F2]/60 dark:bg-[#2A0E0E]/40 hover:bg-[#FEE2E2]/60 dark:hover:bg-[#3A1414]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{n.title}</span>
                <span className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                  {formatDateTime(n.createdAt)}
                </span>
              </div>
              <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">{n.message}</p>
            </button>
          ))}
        </Panel>
      )}
    </div>
  );
};

// SET-01
export const SettingsScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, session, authMode, darkMode, setDarkMode, exportLocalBackup, logout } = useWorkflow();
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);

  if (!db || !session) return null;

  const canManageUsers = hasPermission(session.role, Permission.MANAGE_USERS);
  const canViewAudit = hasPermission(session.role, Permission.VIEW_AUDIT_LOGS);

  const handleBackup = () => {
    const res = exportLocalBackup();
    setBackupNotice(
      res.ok
        ? { ok: true, text: `Backup berhasil diunduh: ${res.data}` }
        : { ok: false, text: res.error ?? 'Gagal membuat backup.' }
    );
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <Panel className="p-6 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold">{session.fullName}</h2>
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">{session.email}</p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <StatusLabel
              label={`${USER_ROLE_META[session.role].label} (${USER_ROLE_META[session.role].shortCode})`}
              tone="info"
            />
            <StatusLabel
              label={authMode === 'firebase' ? 'Google Cloud Sync' : 'Mode Lokal Offline'}
              tone={authMode === 'firebase' ? 'success' : 'warning'}
            />
          </div>
        </div>
      </Panel>

      <Panel className="p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          <div>
            <p className="text-sm font-semibold">Mode Gelap (Dark Theme)</p>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Sesuaikan tampilan untuk kenyamanan mata.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={darkMode}
          onClick={() => setDarkMode(!darkMode)}
          className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer ${
            darkMode ? 'bg-[#C80405]' : 'bg-[#D1D5DB]'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-full bg-white transition-transform ${
              darkMode ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </Panel>

      <Panel className="p-5 space-y-2.5">
        <PWAInstallButton className="w-full justify-start" />
        <SecondaryButton
          icon={<CloudCog className="w-4 h-4" />}
          onClick={() => navigate({ name: 'SYNC_STATUS' })}
          className="w-full justify-start"
        >
          Status Sinkronisasi
        </SecondaryButton>
        <SecondaryButton
          icon={<Download className="w-4 h-4" />}
          onClick={handleBackup}
          className="w-full justify-start"
        >
          Ekspor Backup Lokal ({db.backups.length} file)
        </SecondaryButton>
        {backupNotice && (
          <FieldNote tone={backupNotice.ok ? 'success' : 'danger'} text={backupNotice.text} />
        )}
        {canManageUsers && (
          <SecondaryButton
            icon={<ShieldCheck className="w-4 h-4" />}
            onClick={() => navigate({ name: 'ACCESS_CONTROL' })}
            className="w-full justify-start"
          >
            Pengguna &amp; Hak Akses
          </SecondaryButton>
        )}
        {canViewAudit && (
          <SecondaryButton
            icon={<History className="w-4 h-4" />}
            onClick={() => navigate({ name: 'AUDIT_LOG' })}
            className="w-full justify-start"
          >
            Riwayat Aktivitas (Audit Log)
          </SecondaryButton>
        )}
      </Panel>

      <PrimaryButton
        icon={<LogOut className="w-4 h-4" />}
        onClick={logout}
        className="w-full bg-[#C80405] dark:bg-[#E80102] dark:text-white"
      >
        Keluar dari Akun
      </PrimaryButton>
    </div>
  );
};

// SET-02
export const AccessControlScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db } = useWorkflow();
  if (!db) return null;

  return (
    <div className="space-y-5 max-w-3xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'SETTINGS' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Pengaturan</span>
      </button>

      <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
        {db.users.map((u) => (
          <div key={u.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{u.fullName}</p>
              <p className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] truncate">
                {u.email}
              </p>
            </div>
            <StatusLabel label={USER_ROLE_META[u.role].label} tone="info" />
          </div>
        ))}
      </Panel>
    </div>
  );
};

// SYNC-01
export const SyncStatusScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const {
    db,
    authMode,
    cloudIsAdmin,
    cloudSeedInitialized,
    cloudSyncing,
    initializeCloudSeed,
    triggerManualSync,
  } = useWorkflow();
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'danger'; text: string } | null>(null);
  if (!db) return null;

  return (
    <div className="space-y-5 max-w-3xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'DASHBOARD' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            {authMode === 'firebase'
              ? 'Terhubung ke Firebase Firestore (asia-east1). Lampiran foto tetap tersimpan lokal.'
              : 'Mode offline-first lokal aktif. Masuk dengan Google untuk sinkronisasi Firestore.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {authMode === 'firebase' && cloudIsAdmin && !cloudSeedInitialized && (
            <SecondaryButton
              disabled={cloudSyncing}
              onClick={async () => {
                const res = await initializeCloudSeed();
                setNotice({
                  tone: res.ok ? 'success' : 'danger',
                  text: res.data ?? res.error ?? 'Selesai.',
                });
              }}
            >
              Inisialisasi Data Cloud
            </SecondaryButton>
          )}
          <PrimaryButton
            disabled={cloudSyncing}
            icon={<CloudCog className="w-4 h-4" />}
            onClick={async () => {
              const res = await triggerManualSync();
              setNotice({
                tone: res.ok ? (authMode === 'firebase' ? 'success' : 'warning') : 'danger',
                text: res.data ?? res.error ?? 'Selesai.',
              });
            }}
          >
            {cloudSyncing ? 'Menyinkronkan...' : 'Jalankan Sinkronisasi'}
          </PrimaryButton>
        </div>
      </div>

      {notice && <FieldNote tone={notice.tone} text={notice.text} />}

      {db.syncQueue.length === 0 ? (
        <Panel>
          <EmptyState
            title="Antrean kosong"
            description="Semua perubahan lokal aman tersimpan."
          />
        </Panel>
      ) : (
        <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
          {db.syncQueue.map((item) => {
            const tone: BadgeTone =
              item.status === SyncStatus.SYNCED
                ? 'success'
                : item.status === SyncStatus.CONFLICT_REVIEW
                  ? 'danger'
                  : 'warning';
            return (
              <div key={item.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    {item.entityType} · {item.operation}
                  </span>
                  <StatusLabel
                    label={SYNC_STATUS_LABELS[item.status as SyncStatus] ?? item.status}
                    tone={tone}
                  />
                </div>
                <p className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                  Idempotency: {item.idempotencyKey} · Percobaan: {item.retryCount}
                </p>
                {item.lastError && (
                  <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">{item.lastError}</p>
                )}
              </div>
            );
          })}
        </Panel>
      )}
    </div>
  );
};

// AUDIT-01
export const AuditLogScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db } = useWorkflow();
  if (!db) return null;

  return (
    <div className="space-y-5 max-w-3xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'SETTINGS' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Pengaturan</span>
      </button>

      <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
        {db.auditLogs.map((log) => (
          <div key={log.id} className="p-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-[#C80405] dark:text-[#FF4D4F]">
                {log.action} · {log.actorName}
              </span>
              <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                {formatDateTime(log.createdAt)}
              </span>
            </div>
            <p className="text-sm text-[#374151] dark:text-[#D1D5DB]">{log.detail}</p>
          </div>
        ))}
      </Panel>
    </div>
  );
};
