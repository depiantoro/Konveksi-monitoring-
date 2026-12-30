import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Edit3,
  ImagePlus,
  Network,
  Plus,
  Wallet,
} from 'lucide-react';
import type { AppScreen } from '../components/AppShell';
import {
  EmptyState,
  FieldNote,
  ModalDialog,
  Panel,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  SegmentedFilter,
  StatusLabel,
  TextAreaField,
  TextField,
} from '../components/ui';
import type { EmployeePayrollSummary } from '../core/models';
import { calculatePayroll, formatRupiah, maskIdNumber } from '../core/payrollCalculator';
import { fileToDataUrl } from '../core/imageHelper';
import { hasPermission, Permission } from '../core/permissionEngine';
import { useWorkflow } from '../core/store';

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

// TEAM-01: Daftar Karyawan
export const TeamListScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, session } = useWorkflow();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = query.trim().toLowerCase();
    return db.employees.filter(
      (e) =>
        !q ||
        e.fullName.toLowerCase().includes(q) ||
        e.position.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q)
    );
  }, [db, query]);

  if (!db || !session) return null;
  const canManage = hasPermission(session.role, Permission.MANAGE_USERS);
  const canPayroll = hasPermission(session.role, Permission.VIEW_PAYROLL);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            icon={<Network className="w-4 h-4" />}
            onClick={() => navigate({ name: 'TEAM_ORG' })}
          >
            Struktur Divisi
          </SecondaryButton>
          {canPayroll && (
            <SecondaryButton
              icon={<Wallet className="w-4 h-4" />}
              onClick={() => navigate({ name: 'PAYROLL' })}
            >
              Upah Karyawan
            </SecondaryButton>
          )}
        </div>
        {canManage && (
          <PrimaryButton
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate({ name: 'TEAM_CREATE' })}
          >
            Tambah Karyawan
          </PrimaryButton>
        )}
      </div>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Cari nama, kode, atau jabatan..."
      />

      {filtered.length === 0 ? (
        <Panel>
          <EmptyState
            title="Data karyawan kosong"
            description="Tidak ditemukan karyawan sesuai pencarian."
            actionLabel={canManage ? 'Tambah Karyawan' : undefined}
            onAction={canManage ? () => navigate({ name: 'TEAM_CREATE' }) : undefined}
          />
        </Panel>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((emp) => {
            const deptName = db.departments.find((d) => d.id === emp.departmentId)?.name ?? 'Divisi';
            return (
              <Panel
                key={emp.id}
                className="p-4 hover:border-[#C80405]/50 dark:hover:border-[#FF4D4F]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => navigate({ name: 'TEAM_DETAIL', employeeId: emp.id })}
                  className="w-full flex items-center gap-3.5 text-left cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#ECEEF2] dark:bg-[#1F2227] overflow-hidden flex items-center justify-center shrink-0">
                    {emp.profilePhotoPath ? (
                      <img
                        src={emp.profilePhotoPath}
                        alt={emp.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-bold text-[#111315] dark:text-[#F3F4F6]">
                        {initials(emp.fullName)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                        {emp.employeeCode}
                      </span>
                      <StatusLabel
                        label={emp.status}
                        tone={emp.status === 'Aktif' ? 'success' : 'neutral'}
                      />
                    </div>
                    <p className="text-sm font-semibold truncate">{emp.fullName}</p>
                    <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] truncate">
                      {emp.position} · {deptName}
                    </p>
                  </div>
                </button>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
};

// TEAM-02: Detail Karyawan
export const TeamDetailScreen: React.FC<{
  employeeId: string;
  navigate: (s: AppScreen) => void;
}> = ({ employeeId, navigate }) => {
  const { db, session } = useWorkflow();
  const [preview, setPreview] = useState<{ title: string; url: string } | null>(null);

  if (!db || !session) return null;
  const emp = db.employees.find((e) => e.id === employeeId);
  if (!emp) {
    return (
      <Panel>
        <EmptyState
          title="Karyawan tidak ditemukan"
          description="Periksa kembali data tim."
          actionLabel="Kembali"
          onAction={() => navigate({ name: 'TEAM_LIST' })}
        />
      </Panel>
    );
  }

  const deptName = db.departments.find((d) => d.id === emp.departmentId)?.name ?? 'Divisi';
  const canManage = hasPermission(session.role, Permission.MANAGE_USERS);
  const canPayroll = hasPermission(session.role, Permission.VIEW_PAYROLL);
  const payroll = calculatePayroll(emp, db.tasks, db.taskAssignments);

  return (
    <div className="space-y-5 max-w-3xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'TEAM_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Tim &amp; Karyawan</span>
      </button>

      <Panel className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <button
            type="button"
            disabled={!emp.profilePhotoPath}
            onClick={() =>
              emp.profilePhotoPath &&
              setPreview({ title: `Pas Foto — ${emp.fullName}`, url: emp.profilePhotoPath })
            }
            className="w-20 h-20 rounded-2xl bg-[#ECEEF2] dark:bg-[#1F2227] overflow-hidden flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-default"
          >
            {emp.profilePhotoPath ? (
              <img src={emp.profilePhotoPath} alt={emp.fullName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xl font-bold">{initials(emp.fullName)}</span>
            )}
          </button>
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-[#C80405] dark:text-[#FF4D4F]">
                {emp.employeeCode}
              </span>
              <StatusLabel
                label={emp.status}
                tone={emp.status === 'Aktif' ? 'success' : 'neutral'}
              />
            </div>
            <h2 className="text-xl font-bold">{emp.fullName}</h2>
            <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">{emp.position}</p>
          </div>
          {canManage && (
            <SecondaryButton
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => navigate({ name: 'TEAM_EDIT', employeeId: emp.id })}
            >
              Edit
            </SecondaryButton>
          )}
        </div>

        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 pt-4 border-t border-[#E5E7EB] dark:border-[#262A31] text-sm">
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Divisi</dt>
            <dd className="font-medium mt-0.5">{deptName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">No. Telepon</dt>
            <dd className="font-mono mt-0.5">{emp.phone || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Alamat</dt>
            <dd className="font-medium mt-0.5">{emp.address || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Tanggal Masuk</dt>
            <dd className="font-mono mt-0.5">{emp.joinDate || '-'}</dd>
          </div>
        </dl>
      </Panel>

      <Panel className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <BadgeCheck className="w-4.5 h-4.5 text-[#111315] dark:text-[#F3F4F6]" />
          <h3 className="text-base font-semibold">Tanda Pengenal</h3>
        </div>
        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Jenis Identitas</dt>
            <dd className="font-medium mt-0.5">{emp.idType || 'KTP'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Nomor ID</dt>
            <dd className="font-mono mt-0.5">
              {canManage ? emp.idNumber || '-' : maskIdNumber(emp.idNumber)}
            </dd>
          </div>
        </dl>
        {canManage ? (
          emp.idPhotoPath ? (
            <button
              type="button"
              onClick={() =>
                setPreview({ title: `Foto ${emp.idType} — ${emp.fullName}`, url: emp.idPhotoPath })
              }
              className="block w-full overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#262A31] cursor-pointer"
            >
              <img src={emp.idPhotoPath} alt="Foto tanda pengenal" className="w-full max-h-56 object-cover" />
            </button>
          ) : (
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Belum ada foto tanda pengenal.</p>
          )
        ) : (
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Nomor penuh dan foto tanda pengenal hanya dapat dilihat oleh Owner/Admin.
          </p>
        )}
      </Panel>

      {canPayroll && (
        <Panel className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold">Ringkasan Upah (Khusus Owner)</h3>
            <StatusLabel
              label={emp.payrollStatus}
              tone={emp.payrollStatus === 'Lunas' ? 'success' : 'warning'}
            />
          </div>
          <div className="divide-y divide-[#E5E7EB] dark:divide-[#262A31] text-sm">
            <div className="py-2 flex justify-between">
              <span className="text-[#4B5563] dark:text-[#9CA3AF]">Tugas Selesai</span>
              <span className="font-mono tabular-nums font-medium">{payroll.completedTaskCount} tugas</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-[#4B5563] dark:text-[#9CA3AF]">Tarif per Tugas</span>
              <span className="font-mono tabular-nums font-medium">{formatRupiah(emp.taskRateRupiah)}</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-[#4B5563] dark:text-[#9CA3AF]">Bonus</span>
              <span className="font-mono tabular-nums font-medium">{formatRupiah(payroll.bonusRupiah)}</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-[#4B5563] dark:text-[#9CA3AF]">Potongan</span>
              <span className="font-mono tabular-nums font-medium">{formatRupiah(payroll.deductionRupiah)}</span>
            </div>
            <div className="pt-3 flex justify-between font-bold">
              <span>Total Upah</span>
              <span className="font-mono tabular-nums">{formatRupiah(payroll.totalWageRupiah)}</span>
            </div>
          </div>
          <SecondaryButton
            icon={<Wallet className="w-4 h-4" />}
            onClick={() => navigate({ name: 'PAYROLL' })}
            className="w-full"
          >
            Kelola Upah Karyawan
          </SecondaryButton>
        </Panel>
      )}

      <ModalDialog open={Boolean(preview)} title={preview?.title ?? ''} onClose={() => setPreview(null)}>
        {preview && (
          <img src={preview.url} alt={preview.title} className="w-full max-h-[70vh] object-contain rounded-xl" />
        )}
      </ModalDialog>
    </div>
  );
};

// TEAM-04: Tambah / Edit Karyawan
export const EmployeeFormScreen: React.FC<{
  employeeId?: string;
  navigate: (s: AppScreen) => void;
}> = ({ employeeId, navigate }) => {
  const { db, saveEmployee } = useWorkflow();
  const existing = employeeId ? db?.employees.find((e) => e.id === employeeId) ?? null : null;

  const [employeeCode, setEmployeeCode] = useState(
    existing?.employeeCode ?? `EMP-${String((db?.employees.length ?? 0) + 1).padStart(3, '0')}`
  );
  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [position, setPosition] = useState(existing?.position ?? '');
  const [departmentId, setDepartmentId] = useState(
    existing?.departmentId ?? db?.departments[0]?.id ?? ''
  );
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [status, setStatus] = useState(existing?.status ?? 'Aktif');
  const [idType, setIdType] = useState(existing?.idType ?? 'KTP');
  const [idNumber, setIdNumber] = useState(existing?.idNumber ?? '');
  const [idPhotoPath, setIdPhotoPath] = useState(existing?.idPhotoPath ?? '');
  const [profilePhotoPath, setProfilePhotoPath] = useState(existing?.profilePhotoPath ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [joinDate, setJoinDate] = useState(existing?.joinDate ?? '');
  const [taskRate, setTaskRate] = useState(String(existing?.taskRateRupiah ?? 50_000));
  const [error, setError] = useState<string | null>(null);

  const profileRef = useRef<HTMLInputElement>(null);
  const idRef = useRef<HTMLInputElement>(null);

  if (!db) return null;

  const handlePhoto = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'profile' | 'id'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await fileToDataUrl(file, target === 'profile' ? 512 : 768, 0.78);
      if (target === 'profile') setProfilePhotoPath(url);
      else setIdPhotoPath(url);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat gambar.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveEmployee({
      existing,
      employeeCode,
      fullName,
      position,
      departmentId,
      phone,
      status,
      idType,
      idNumber,
      idPhotoPath,
      profilePhotoPath,
      address,
      joinDate,
      taskRateRupiah: Number.parseInt(taskRate.replace(/\D/g, ''), 10) || 0,
    });
    if (res.ok && res.data) {
      navigate({ name: 'TEAM_DETAIL', employeeId: res.data.id });
    } else {
      setError(res.error ?? 'Gagal menyimpan data.');
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() =>
          existing
            ? navigate({ name: 'TEAM_DETAIL', employeeId: existing.id })
            : navigate({ name: 'TEAM_LIST' })
        }
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      <Panel className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Pas Foto */}
          <div className="flex items-center gap-4">
            <div className="w-18 h-18 rounded-2xl bg-[#ECEEF2] dark:bg-[#1F2227] overflow-hidden flex items-center justify-center shrink-0">
              {profilePhotoPath ? (
                <img src={profilePhotoPath} alt="Pas foto" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-semibold text-[#6B7280]">FOTO</span>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold">Pas Foto Karyawan</p>
              <div className="flex items-center gap-2">
                <input
                  ref={profileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhoto(e, 'profile')}
                />
                <SecondaryButton
                  type="button"
                  icon={<ImagePlus className="w-4 h-4" />}
                  onClick={() => profileRef.current?.click()}
                >
                  Pilih Foto
                </SecondaryButton>
                {profilePhotoPath && (
                  <button
                    type="button"
                    onClick={() => setProfilePhotoPath('')}
                    className="text-xs font-semibold text-[#C80405] dark:text-[#FF6B6B] hover:underline cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <TextField
              label="Kode Karyawan *"
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
            />
            <TextField
              label="Nama Lengkap *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <TextField
              label="Jabatan"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
            />
            <TextField
              label="No. Telepon"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <TextAreaField
            label="Alamat Lengkap"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <TextField
              label="Tanggal Masuk"
              type="date"
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
            />
            <TextField
              label="Tarif Upah per Tugas Selesai (Rp)"
              inputMode="numeric"
              value={taskRate}
              onChange={(e) => setTaskRate(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">Divisi</span>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm"
              >
                {db.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                Status Karyawan
              </span>
              <SegmentedFilter
                selected={status}
                onSelect={setStatus}
                options={[
                  { value: 'Aktif', label: 'Aktif' },
                  { value: 'Nonaktif', label: 'Nonaktif' },
                ]}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#262A31] space-y-3">
            <p className="text-sm font-semibold">Tanda Pengenal (Disimpan Lokal)</p>
            <SegmentedFilter
              selected={idType}
              onSelect={setIdType}
              options={['KTP', 'SIM', 'Paspor', 'Lainnya'].map((v) => ({ value: v, label: v }))}
            />
            <TextField
              label={`Nomor ${idType}`}
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
            />
            {idPhotoPath && (
              <img
                src={idPhotoPath}
                alt="Pratinjau foto ID"
                className="w-full max-h-48 object-cover rounded-xl border border-[#E5E7EB] dark:border-[#262A31]"
              />
            )}
            <div className="flex items-center gap-2">
              <input
                ref={idRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhoto(e, 'id')}
              />
              <SecondaryButton
                type="button"
                icon={<ImagePlus className="w-4 h-4" />}
                onClick={() => idRef.current?.click()}
              >
                Unggah Foto ID
              </SecondaryButton>
              {idPhotoPath && (
                <button
                  type="button"
                  onClick={() => setIdPhotoPath('')}
                  className="text-xs font-semibold text-[#C80405] dark:text-[#FF6B6B] hover:underline cursor-pointer"
                >
                  Hapus Foto ID
                </button>
              )}
            </div>
          </div>

          {error && <FieldNote tone="danger" text={error} />}

          <PrimaryButton type="submit" className="w-full">
            Simpan Data Karyawan
          </PrimaryButton>
        </form>
      </Panel>
    </div>
  );
};

// PAYROLL-01: Cek & Kelola Upah Semua Karyawan (Owner Only)
export const PayrollScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, session, updateEmployeePayroll } = useWorkflow();
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [editing, setEditing] = useState<EmployeePayrollSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [rateInput, setRateInput] = useState('0');
  const [bonusInput, setBonusInput] = useState('0');
  const [deductionInput, setDeductionInput] = useState('0');
  const [noteInput, setNoteInput] = useState('');
  const [statusInput, setStatusInput] = useState<'Belum' | 'Lunas'>('Belum');

  const summaries = useMemo(() => {
    if (!db) return [];
    return db.employees.map((e) => calculatePayroll(e, db.tasks, db.taskAssignments));
  }, [db]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries.filter((s) => {
      const matchQuery =
        !q ||
        s.employee.fullName.toLowerCase().includes(q) ||
        s.employee.position.toLowerCase().includes(q);
      const matchStatus = filterStatus === 'ALL' || s.employee.payrollStatus === filterStatus;
      return matchQuery && matchStatus;
    });
  }, [summaries, query, filterStatus]);

  if (!db || !session) return null;
  if (!hasPermission(session.role, Permission.MANAGE_PAYROLL)) {
    return (
      <Panel>
        <EmptyState
          title="Akses Dibatasi"
          description="Halaman upah semua karyawan hanya dapat diakses oleh Owner."
          actionLabel="Kembali"
          onAction={() => navigate({ name: 'DASHBOARD' })}
        />
      </Panel>
    );
  }

  const totalAll = summaries.reduce((acc, s) => acc + s.totalWageRupiah, 0);
  const paidCount = summaries.filter((s) => s.employee.payrollStatus === 'Lunas').length;
  const unpaidCount = summaries.length - paidCount;

  const openEdit = (s: EmployeePayrollSummary) => {
    setEditing(s);
    setRateInput(String(s.employee.taskRateRupiah));
    setBonusInput(String(s.employee.bonusRupiah));
    setDeductionInput(String(s.employee.deductionRupiah));
    setNoteInput(s.employee.payrollNote);
    setStatusInput(s.employee.payrollStatus);
  };

  const previewTotal = editing
    ? Math.max(
        0,
        editing.completedTaskCount * (Number.parseInt(rateInput, 10) || 0) +
          (Number.parseInt(bonusInput, 10) || 0) -
          (Number.parseInt(deductionInput, 10) || 0)
      )
    : 0;

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate({ name: 'TEAM_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Tim</span>
      </button>

      <Panel className="p-6">
        <p className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
          Total Upah (Tugas Selesai + Bonus − Potongan)
        </p>
        <p className="text-3xl font-bold font-mono tabular-nums mt-1">{formatRupiah(totalAll)}</p>
        <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-1 font-mono tabular-nums">
          {paidCount} lunas · {unpaidCount} belum lunas · {db.employees.length} karyawan
        </p>
      </Panel>

      {notice && <FieldNote tone="success" text={notice} />}

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Cari nama atau jabatan karyawan..."
          className="flex-1"
        />
        <SegmentedFilter
          selected={filterStatus}
          onSelect={setFilterStatus}
          options={[
            { value: 'ALL', label: 'Semua' },
            { value: 'Belum', label: 'Belum' },
            { value: 'Lunas', label: 'Lunas' },
          ]}
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((s) => {
          const emp = s.employee;
          return (
            <Panel key={emp.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{emp.fullName}</p>
                  <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] truncate">
                    {emp.employeeCode} · {emp.position}
                  </p>
                </div>
                <StatusLabel
                  label={emp.payrollStatus}
                  tone={emp.payrollStatus === 'Lunas' ? 'success' : 'warning'}
                />
              </div>
              <div className="text-xs space-y-1.5 border-t border-[#E5E7EB] dark:border-[#262A31] pt-3">
                <div className="flex justify-between">
                  <span className="text-[#4B5563] dark:text-[#9CA3AF]">
                    {s.completedTaskCount} tugas × {formatRupiah(emp.taskRateRupiah)}
                  </span>
                  <span className="font-mono tabular-nums">{formatRupiah(s.baseWageRupiah)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4B5563] dark:text-[#9CA3AF]">Bonus</span>
                  <span className="font-mono tabular-nums">+ {formatRupiah(s.bonusRupiah)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4B5563] dark:text-[#9CA3AF]">Potongan</span>
                  <span className="font-mono tabular-nums">− {formatRupiah(s.deductionRupiah)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-[#E5E7EB] dark:border-[#262A31]">
                  <span>Total Upah</span>
                  <span className="font-mono tabular-nums">{formatRupiah(s.totalWageRupiah)}</span>
                </div>
              </div>
              {emp.payrollNote && (
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Catatan: {emp.payrollNote}</p>
              )}
              <SecondaryButton
                icon={<Edit3 className="w-4 h-4" />}
                onClick={() => openEdit(s)}
                className="w-full"
              >
                Atur Upah / Status Bayar
              </SecondaryButton>
            </Panel>
          );
        })}
      </div>

      <ModalDialog
        open={Boolean(editing)}
        title={`Atur Upah · ${editing?.employee.fullName ?? ''}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div className="space-y-4">
            <p className="text-xs font-mono tabular-nums font-semibold text-[#C80405] dark:text-[#FF4D4F]">
              Tugas selesai: {editing.completedTaskCount} · Estimasi total: {formatRupiah(previewTotal)}
            </p>
            <TextField
              label="Tarif per Tugas (Rp)"
              inputMode="numeric"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value.replace(/\D/g, ''))}
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Bonus Manual (Rp)"
                inputMode="numeric"
                value={bonusInput}
                onChange={(e) => setBonusInput(e.target.value.replace(/\D/g, ''))}
              />
              <TextField
                label="Potongan Manual (Rp)"
                inputMode="numeric"
                value={deductionInput}
                onChange={(e) => setDeductionInput(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <TextField
              label="Catatan"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold">Status Pembayaran</span>
              <SegmentedFilter
                selected={statusInput}
                onSelect={(v) => setStatusInput(v as 'Belum' | 'Lunas')}
                options={[
                  { value: 'Belum', label: 'Belum' },
                  { value: 'Lunas', label: 'Lunas' },
                ]}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setEditing(null)}>Batal</SecondaryButton>
              <PrimaryButton
                onClick={() => {
                  const res = updateEmployeePayroll({
                    employeeId: editing.employee.id,
                    employeeName: editing.employee.fullName,
                    taskRateRupiah: Number.parseInt(rateInput, 10) || 0,
                    bonusRupiah: Number.parseInt(bonusInput, 10) || 0,
                    deductionRupiah: Number.parseInt(deductionInput, 10) || 0,
                    payrollStatus: statusInput,
                    payrollNote: noteInput,
                  });
                  setNotice(
                    res.ok
                      ? `Upah ${editing.employee.fullName} berhasil diperbarui (${statusInput}).`
                      : res.error ?? null
                  );
                  setEditing(null);
                }}
              >
                Simpan
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};

// TEAM-03: Divisi & Kelompok
export const OrganizationStructureScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({
  navigate,
}) => {
  const { db } = useWorkflow();
  if (!db) return null;

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate({ name: 'TEAM_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Tim</span>
      </button>

      <div className="grid md:grid-cols-2 gap-4">
        {db.departments.map((dept) => {
          const deptTeams = db.teams.filter((t) => t.departmentId === dept.id);
          const empCount = db.employees.filter((e) => e.departmentId === dept.id).length;
          return (
            <Panel key={dept.id} className="p-5 space-y-3">
              <div>
                <h3 className="text-base font-bold">{dept.name}</h3>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                  {dept.workDomain} · {dept.location} · {empCount} karyawan
                </p>
              </div>
              <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#262A31] space-y-1.5">
                <p className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                  Kelompok Kerja
                </p>
                {deptTeams.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">Belum ada kelompok kerja.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {deptTeams.map((t) => (
                      <li key={t.id} className="font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                        {t.name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
};
