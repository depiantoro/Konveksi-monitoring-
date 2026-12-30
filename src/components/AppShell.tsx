import React from 'react';
import {
  BarChart3,
  Bell,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { USER_ROLE_META, UserRole } from '../core/enums';
import type { ActiveSession } from '../core/models';
import { SyncStatusButton } from './ui';
import { OfflineBanner } from './PWAControls';

export type AppScreen =
  | { name: 'DASHBOARD' }
  | { name: 'TASK_LIST' }
  | { name: 'TASK_DETAIL'; taskId: string }
  | { name: 'TASK_CREATE' }
  | { name: 'TASK_ASSIGN'; taskId: string }
  | { name: 'TASK_CHECKLIST'; taskId: string }
  | { name: 'TEAM_LIST' }
  | { name: 'TEAM_DETAIL'; employeeId: string }
  | { name: 'TEAM_ORG' }
  | { name: 'TEAM_CREATE' }
  | { name: 'TEAM_EDIT'; employeeId: string }
  | { name: 'PAYROLL' }
  | { name: 'REPORT_LIST' }
  | { name: 'REPORT_FORM'; attachedPhotoDataUrl?: string; attachedPhotoName?: string; taskId?: string }
  | { name: 'REPORT_CAMERA' }
  | { name: 'REPORT_OCR_SCAN' }
  | { name: 'REPORT_OCR_REVIEW' }
  | { name: 'REPORT_DETAIL'; reportId: string }
  | { name: 'REPORT_APPROVAL'; reportId: string }
  | { name: 'ANALYTICS' }
  | { name: 'NOTIFICATIONS' }
  | { name: 'SETTINGS' }
  | { name: 'ACCESS_CONTROL' }
  | { name: 'SYNC_STATUS' }
  | { name: 'AUDIT_LOG' };

interface NavItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  target: AppScreen;
  activeNames: AppScreen['name'][];
}

export const AppShell: React.FC<{
  session: ActiveSession;
  screen: AppScreen;
  navigate: (screen: AppScreen) => void;
  pendingSyncCount: number;
  unreadNotifCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}> = ({
  session,
  screen,
  navigate,
  pendingSyncCount,
  unreadNotifCount,
  darkMode,
  onToggleDarkMode,
  onLogout,
  children,
}) => {
  const isEmployee = session.role === UserRole.KARYAWAN;
  const navItems: NavItem[] = [
    {
      id: 'home',
      label: 'Beranda',
      icon: LayoutDashboard,
      target: { name: 'DASHBOARD' },
      activeNames: ['DASHBOARD'],
    },
    {
      id: 'tasks',
      label: 'Tugas',
      icon: ClipboardList,
      target: { name: 'TASK_LIST' },
      activeNames: ['TASK_LIST', 'TASK_DETAIL', 'TASK_CREATE', 'TASK_ASSIGN', 'TASK_CHECKLIST'],
    },
    ...(!isEmployee
      ? [
          {
            id: 'team',
            label: 'Tim',
            icon: Users,
            target: { name: 'TEAM_LIST' } as AppScreen,
            activeNames: ['TEAM_LIST', 'TEAM_DETAIL', 'TEAM_ORG', 'TEAM_CREATE', 'TEAM_EDIT', 'PAYROLL'] as AppScreen['name'][],
          },
        ]
      : []),
    {
      id: 'reports',
      label: 'Laporan',
      icon: FileText,
      target: { name: 'REPORT_LIST' },
      activeNames: [
        'REPORT_LIST',
        'REPORT_FORM',
        'REPORT_CAMERA',
        'REPORT_OCR_SCAN',
        'REPORT_OCR_REVIEW',
        'REPORT_DETAIL',
        'REPORT_APPROVAL',
      ],
    },
    ...(!isEmployee
      ? [
          {
            id: 'analytics',
            label: 'Analitik',
            icon: BarChart3,
            target: { name: 'ANALYTICS' } as AppScreen,
            activeNames: ['ANALYTICS'] as AppScreen['name'][],
          },
        ]
      : []),
    {
      id: 'settings',
      label: isEmployee ? 'Profil' : 'Atur',
      icon: Settings,
      target: { name: 'SETTINGS' },
      activeNames: ['SETTINGS', 'ACCESS_CONTROL', 'SYNC_STATUS', 'AUDIT_LOG', 'NOTIFICATIONS'],
    },
  ];

  const pageTitle: Record<AppScreen['name'], string> = {
    DASHBOARD: `Dashboard ${USER_ROLE_META[session.role].label}`,
    TASK_LIST: 'Daftar Pekerjaan',
    TASK_DETAIL: 'Detail Pekerjaan',
    TASK_CREATE: 'Tambah Pekerjaan',
    TASK_ASSIGN: 'Pembagian Tugas Tim',
    TASK_CHECKLIST: 'Checklist Pekerjaan',
    TEAM_LIST: 'Tim & Karyawan',
    TEAM_DETAIL: 'Detail Karyawan',
    TEAM_ORG: 'Divisi & Kelompok',
    TEAM_CREATE: 'Tambah Karyawan',
    TEAM_EDIT: 'Edit Data Karyawan',
    PAYROLL: 'Upah Semua Karyawan',
    REPORT_LIST: 'Laporan Kerja',
    REPORT_FORM: 'Formulir Laporan',
    REPORT_CAMERA: 'Kamera Laporan',
    REPORT_OCR_SCAN: 'OCR Scanner',
    REPORT_OCR_REVIEW: 'Pemeriksaan Hasil OCR',
    REPORT_DETAIL: 'Detail Laporan',
    REPORT_APPROVAL: 'Persetujuan Laporan',
    ANALYTICS: 'Analitik & Forecast',
    NOTIFICATIONS: 'Notifikasi',
    SETTINGS: 'Pengaturan & Profil',
    ACCESS_CONTROL: 'Pengguna & Hak Akses',
    SYNC_STATUS: 'Sinkronisasi Offline–Online',
    AUDIT_LOG: 'Riwayat Aktivitas',
  };

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] dark:bg-[#0B0C0E] text-[#111315] dark:text-[#F3F4F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-[#E5E7EB] dark:border-[#22262C] bg-white dark:bg-[#141619]">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#E5E7EB] dark:border-[#22262C]">
          <div className="w-10 h-10 rounded-lg bg-white p-1 flex items-center justify-center shrink-0 border border-[#E5E7EB]">
            <img
              src="/brand_logo_saputra_group.png"
              alt="Logo Saputra Group"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="font-bold tracking-tight text-sm whitespace-nowrap truncate">
            Saputra Group
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.activeNames.includes(screen.name);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.target)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#111315] text-white dark:bg-[#F3F4F6] dark:text-[#111315]'
                    : 'text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227] hover:text-[#111315] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E7EB] dark:border-[#22262C] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{session.fullName}</p>
              <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] truncate">
                {USER_ROLE_META[session.role].label} · {USER_ROLE_META[session.role].shortCode}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Ubah tema"
              className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227] text-[#4B5563] dark:text-[#9CA3AF] cursor-pointer shrink-0"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] text-xs font-semibold text-[#C80405] dark:text-[#FF6B6B] hover:bg-[#FEE2E2]/40 dark:hover:bg-[#5C0A0A]/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 flex items-center justify-between gap-4 border-b border-[#E5E7EB] dark:border-[#22262C] bg-white/95 dark:bg-[#141619]/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/brand_logo_saputra_group.png"
              alt="Saputra Group"
              className="lg:hidden w-8 h-8 object-contain rounded-md bg-white p-0.5 border border-[#E5E7EB]"
            />
            <div className="min-w-0">
              <h1 className="text-base lg:text-lg font-bold tracking-tight truncate">
                {pageTitle[screen.name]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <SyncStatusButton
              pendingCount={pendingSyncCount}
              onClick={() => navigate({ name: 'SYNC_STATUS' })}
            />
            <button
              type="button"
              onClick={() => navigate({ name: 'NOTIFICATIONS' })}
              aria-label="Notifikasi"
              className="relative w-10 h-10 rounded-xl flex items-center justify-center border border-[#E5E7EB] dark:border-[#262A31] bg-white dark:bg-[#141619] hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227] cursor-pointer"
            >
              <Bell className="w-4.5 h-4.5" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C80405] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[#E5E7EB] dark:border-[#22262C] bg-white dark:bg-[#141619] flex items-center justify-around px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.activeNames.includes(screen.name);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.target)}
              className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-[#C80405] dark:text-[#FF4D4F]'
                  : 'text-[#6B7280] dark:text-[#9CA3AF]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
      <OfflineBanner />
    </div>
  );
};
