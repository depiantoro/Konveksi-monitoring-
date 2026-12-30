import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  FilePlus2,
  ImagePlus,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { AppScreen } from '../components/AppShell';
import {
  BadgeTone,
  EmptyState,
  FieldNote,
  ModalDialog,
  Panel,
  PrimaryButton,
  ProgressBar,
  SearchInput,
  SecondaryButton,
  SegmentedFilter,
  StatusLabel,
  TextAreaField,
  TextField,
} from '../components/ui';
import { TASK_STATUS_LABELS, TaskStatus, WORK_DOMAIN_LIST } from '../core/enums';
import { formatFullDate, formatShortDate } from '../core/idGenerator';
import { fileToDataUrl } from '../core/imageHelper';
import { hasPermission, Permission } from '../core/permissionEngine';
import { useWorkflow } from '../core/store';

function getTaskTone(status: string): BadgeTone {
  if (status === TaskStatus.COMPLETED) return 'success';
  if (status === TaskStatus.OVERDUE) return 'danger';
  if (status === TaskStatus.IN_PROGRESS) return 'info';
  return 'warning';
}

// TASK-01: Daftar Pekerjaan
export const TaskListScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, session } = useWorkflow();
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const filtered = useMemo(() => {
    if (!db) return [];
    return db.tasks.filter((t) => {
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q || t.title.toLowerCase().includes(q) || t.workDomain.toLowerCase().includes(q) || t.location.toLowerCase().includes(q);
      const matchStatus = filterStatus === 'ALL' || t.status === filterStatus;
      return matchQuery && matchStatus;
    });
  }, [db, query, filterStatus]);

  if (!db || !session) return null;
  const canCreate = hasPermission(session.role, Permission.CREATE_TASK);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedFilter
          selected={filterStatus}
          onSelect={setFilterStatus}
          options={[
            { value: 'ALL', label: 'Semua' },
            { value: TaskStatus.PENDING, label: 'Menunggu' },
            { value: TaskStatus.IN_PROGRESS, label: 'Berjalan' },
            { value: TaskStatus.COMPLETED, label: 'Selesai' },
            { value: TaskStatus.OVERDUE, label: 'Terlambat' },
          ]}
        />
        {canCreate && (
          <PrimaryButton
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate({ name: 'TASK_CREATE' })}
          >
            Tambah Pekerjaan
          </PrimaryButton>
        )}
      </div>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Cari judul, jenis pekerjaan, atau lokasi..."
      />

      {filtered.length === 0 ? (
        <Panel>
          <EmptyState
            title="Belum ada pekerjaan"
            description="Ubah kata kunci pencarian atau tambahkan pekerjaan baru."
            actionLabel={canCreate ? 'Tambah Tugas' : undefined}
            onAction={canCreate ? () => navigate({ name: 'TASK_CREATE' }) : undefined}
          />
        </Panel>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((task) => {
            const deptName = db.departments.find((d) => d.id === task.departmentId)?.name ?? 'Divisi';
            const assignees = db.taskAssignments
              .filter((a) => a.taskId === task.id)
              .map((a) => db.employees.find((e) => e.id === a.employeeId)?.fullName)
              .filter(Boolean);
            return (
              <Panel
                key={task.id}
                className="p-5 hover:border-[#C80405]/50 dark:hover:border-[#FF4D4F]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => navigate({ name: 'TASK_DETAIL', taskId: task.id })}
                  className="w-full text-left space-y-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF] truncate">
                      {deptName} · {task.priority}
                    </span>
                    <StatusLabel
                      label={TASK_STATUS_LABELS[task.status as TaskStatus] ?? task.status}
                      tone={getTaskTone(task.status)}
                    />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold line-clamp-2">{task.title}</h3>
                    <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] mt-1 line-clamp-2">
                      {task.instruction}
                    </p>
                  </div>
                  <ProgressBar percent={task.progressPercent} heightClass="h-1.5" />
                  <div className="flex items-center justify-between text-xs text-[#4B5563] dark:text-[#9CA3AF] font-mono tabular-nums">
                    <span>Progres {task.progressPercent}%</span>
                    <span>Tenggat {formatShortDate(task.dueAt)}</span>
                  </div>
                  {assignees.length > 0 && (
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                      Tim: {assignees.join(', ')}
                    </p>
                  )}
                </button>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
};

// TASK-02: Detail Pekerjaan
export const TaskDetailScreen: React.FC<{
  taskId: string;
  navigate: (s: AppScreen) => void;
}> = ({ taskId, navigate }) => {
  const { db, session, updateTaskImage } = useWorkflow();
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [showFullImage, setShowFullImage] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!db || !session) return null;
  const task = db.tasks.find((t) => t.id === taskId);
  if (!task) {
    return (
      <Panel>
        <EmptyState
          title="Pekerjaan tidak ditemukan"
          description="Data mungkin telah dihapus atau belum tersinkron."
          actionLabel="Kembali ke Daftar"
          onAction={() => navigate({ name: 'TASK_LIST' })}
        />
      </Panel>
    );
  }

  const checklists = db.taskChecklists
    .filter((c) => c.taskId === task.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const assignees = db.taskAssignments
    .filter((a) => a.taskId === task.id)
    .map((a) => db.employees.find((e) => e.id === a.employeeId))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  const deptName = db.departments.find((d) => d.id === task.departmentId)?.name ?? 'Divisi';
  const canEditImage = hasPermission(session.role, Permission.ADD_TASK_IMAGE);
  const canAssign = hasPermission(session.role, Permission.ASSIGN_TASK);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file, 960, 0.78);
      const res = updateTaskImage(task.id, dataUrl, file.name);
      setImageNotice(res.ok ? 'Gambar tugas diperbarui.' : res.error ?? 'Gagal memperbarui gambar.');
    } catch (err) {
      setImageNotice(err instanceof Error ? err.message : 'Gagal membaca gambar.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'TASK_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Daftar Pekerjaan</span>
      </button>

      <Panel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
            {deptName} · {task.workDomain}
          </span>
          <StatusLabel
            label={TASK_STATUS_LABELS[task.status as TaskStatus] ?? task.status}
            tone={getTaskTone(task.status)}
          />
        </div>
        <div>
          <h2 className="text-2xl font-bold">{task.title}</h2>
          <p className="text-sm text-[#374151] dark:text-[#D1D5DB] mt-2 leading-relaxed">
            {task.instruction || 'Tidak ada instruksi tambahan.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
          <span>Lokasi: {task.location}</span>
          <span>Prioritas: {task.priority}</span>
          <span className="font-mono tabular-nums">Tenggat: {formatFullDate(task.dueAt)}</span>
          <span className="font-mono tabular-nums">Versi v{task.version}</span>
        </div>
        <div className="space-y-2 pt-2">
          <ProgressBar percent={task.progressPercent} heightClass="h-2.5" />
          <p className="text-xs font-mono tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
            Progres: {task.progressPercent}% · {checklists.filter((c) => c.isDone).length}/{checklists.length} checklist selesai
          </p>
        </div>
        {assignees.length > 0 && (
          <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#262A31]">
            <p className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF] mb-1">
              Karyawan Ditugaskan
            </p>
            <p className="text-sm">{assignees.map((e) => `${e.fullName} (${e.position})`).join(' · ')}</p>
          </div>
        )}
      </Panel>

      {(task.imagePath || canEditImage) && (
        <Panel className="p-6 space-y-3">
          <h3 className="text-base font-semibold">Gambar Instruksi Tugas</h3>
          {task.imagePath ? (
            <button
              type="button"
              onClick={() => setShowFullImage(true)}
              className="block w-full overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#262A31] cursor-pointer"
            >
              <img
                src={task.imagePath}
                alt={`Gambar instruksi ${task.title}`}
                className="w-full max-h-72 object-cover"
              />
            </button>
          ) : (
            <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
              Belum ada gambar instruksi. Khusus Owner dapat melampirkan foto referensi untuk karyawan.
            </p>
          )}
          {canEditImage && (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />
              <SecondaryButton
                icon={<ImagePlus className="w-4 h-4" />}
                onClick={() => fileRef.current?.click()}
              >
                {task.imagePath ? 'Ganti Gambar' : 'Unggah Gambar'}
              </SecondaryButton>
              {task.imagePath && (
                <button
                  type="button"
                  onClick={() => {
                    const res = updateTaskImage(task.id, null, null);
                    setImageNotice(res.ok ? 'Gambar tugas dihapus.' : res.error ?? null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C80405] dark:text-[#FF6B6B] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Gambar</span>
                </button>
              )}
            </div>
          )}
          {imageNotice && <FieldNote tone="success" text={imageNotice} />}
        </Panel>
      )}

      <div className="flex flex-wrap gap-3">
        <PrimaryButton
          icon={<FilePlus2 className="w-4 h-4" />}
          onClick={() => navigate({ name: 'REPORT_FORM', taskId: task.id })}
        >
          Buat Laporan Pekerjaan
        </PrimaryButton>
        <SecondaryButton
          icon={<CheckSquare className="w-4 h-4" />}
          onClick={() => navigate({ name: 'TASK_CHECKLIST', taskId: task.id })}
        >
          Kelola Checklist ({checklists.length})
        </SecondaryButton>
        {canAssign && (
          <SecondaryButton
            icon={<UserPlus className="w-4 h-4" />}
            onClick={() => navigate({ name: 'TASK_ASSIGN', taskId: task.id })}
          >
            Pembagian Tugas Tim
          </SecondaryButton>
        )}
      </div>

      <ModalDialog open={showFullImage} title="Gambar Instruksi Tugas" onClose={() => setShowFullImage(false)}>
        {task.imagePath && (
          <img
            src={task.imagePath}
            alt="Gambar instruksi penuh"
            className="w-full max-h-[70vh] object-contain rounded-xl"
          />
        )}
      </ModalDialog>
    </div>
  );
};

// TASK-03: Tambah Pekerjaan
export const TaskCreateScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db, session, createTask } = useWorkflow();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [instruction, setInstruction] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'Sedang' | 'Tinggi'>('Sedang');
  const [departmentId, setDepartmentId] = useState(db?.departments[0]?.id ?? '');
  const [workDomain, setWorkDomain] = useState(WORK_DOMAIN_LIST[0]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!db || !session) return null;
  const canAddImage = hasPermission(session.role, Permission.ADD_TASK_IMAGE);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file, 960, 0.78);
      setImagePath(dataUrl);
      setImageFileName(file.name);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dueAt = dueDate ? new Date(`${dueDate}T17:00:00`).getTime() : Date.now() + 2 * 86400_000;
    const res = createTask({
      title,
      instruction,
      departmentId: departmentId || db.departments[0]?.id || '',
      workDomain,
      location,
      priority,
      dueAt,
      imagePath,
      imageFileName,
    });
    if (res.ok && res.data) {
      navigate({ name: 'TASK_DETAIL', taskId: res.data.id });
    } else {
      setError(res.error ?? 'Gagal menyimpan pekerjaan.');
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'TASK_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      <Panel className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <TextField
            label="Judul Pekerjaan *"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            placeholder="cth: Produksi Batch #105"
          />
          <TextAreaField
            label="Instruksi / Detail"
            rows={3}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Jelaskan langkah kerja dan target hasil..."
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <TextField
              label="Lokasi"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Workshop Utama"
            />
            <TextField
              label="Tenggat Waktu"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                Jenis Pekerjaan
              </span>
              <select
                value={workDomain}
                onChange={(e) => setWorkDomain(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm"
              >
                {WORK_DOMAIN_LIST.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </label>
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
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
              Prioritas
            </span>
            <SegmentedFilter
              selected={priority}
              onSelect={(v) => setPriority(v as 'Normal' | 'Sedang' | 'Tinggi')}
              options={[
                { value: 'Normal', label: 'Normal' },
                { value: 'Sedang', label: 'Sedang' },
                { value: 'Tinggi', label: 'Tinggi' },
              ]}
            />
          </div>

          {canAddImage && (
            <div className="space-y-2 pt-2 border-t border-[#E5E7EB] dark:border-[#262A31]">
              <p className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                Gambar Instruksi Tugas (Khusus Owner)
              </p>
              {imagePath && (
                <img
                  src={imagePath}
                  alt="Pratinjau gambar tugas"
                  className="w-full max-h-52 object-cover rounded-xl border border-[#E5E7EB] dark:border-[#262A31]"
                />
              )}
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImagePick}
                />
                <SecondaryButton
                  type="button"
                  icon={<ImagePlus className="w-4 h-4" />}
                  onClick={() => fileRef.current?.click()}
                >
                  Pilih Gambar
                </SecondaryButton>
                {imagePath && (
                  <button
                    type="button"
                    onClick={() => {
                      setImagePath(null);
                      setImageFileName(null);
                    }}
                    className="text-xs font-semibold text-[#C80405] dark:text-[#FF6B6B] hover:underline cursor-pointer"
                  >
                    Hapus Gambar
                  </button>
                )}
              </div>
            </div>
          )}

          {error && <FieldNote tone="danger" text={error} />}

          <div className="pt-2">
            <PrimaryButton type="submit" className="w-full">
              Simpan Pekerjaan
            </PrimaryButton>
          </div>
        </form>
      </Panel>
    </div>
  );
};

// TASK-04: Pembagian Tugas Tim
export const TaskAssignScreen: React.FC<{
  taskId: string;
  navigate: (s: AppScreen) => void;
}> = ({ taskId, navigate }) => {
  const { db, assignTask } = useWorkflow();
  const [notice, setNotice] = useState<string | null>(null);

  if (!db) return null;
  const task = db.tasks.find((t) => t.id === taskId);
  const assignedIds = new Set(
    db.taskAssignments.filter((a) => a.taskId === taskId).map((a) => a.employeeId)
  );

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'TASK_DETAIL', taskId })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Detail Tugas</span>
      </button>

      {task && <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">Tugas: <strong>{task.title}</strong></p>}
      {notice && <FieldNote tone="success" text={notice} />}

      <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
        {db.employees.map((emp) => {
          const isAssigned = assignedIds.has(emp.id);
          return (
            <div key={emp.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{emp.fullName}</p>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                  {emp.employeeCode} · {emp.position}
                </p>
              </div>
              {isAssigned ? (
                <StatusLabel label="Sudah ditugaskan" tone="success" />
              ) : (
                <SecondaryButton
                  onClick={() => {
                    const res = assignTask(taskId, emp.id, emp.teamId);
                    setNotice(res.ok ? `Berhasil menugaskan ${emp.fullName}.` : res.error ?? null);
                  }}
                >
                  Tugaskan
                </SecondaryButton>
              )}
            </div>
          );
        })}
      </Panel>
    </div>
  );
};

// TASK-05: Checklist Pekerjaan
export const TaskChecklistScreen: React.FC<{
  taskId: string;
  navigate: (s: AppScreen) => void;
}> = ({ taskId, navigate }) => {
  const { db, addChecklist, toggleChecklist } = useWorkflow();
  const [newItem, setNewItem] = useState('');

  if (!db) return null;
  const items = db.taskChecklists
    .filter((c) => c.taskId === taskId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    addChecklist(taskId, newItem);
    setNewItem('');
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'TASK_DETAIL', taskId })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Detail Tugas</span>
      </button>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Aktivitas checklist baru..."
          className="flex-1 h-11 px-3.5 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#141619] text-sm"
        />
        <PrimaryButton type="submit">Tambah</PrimaryButton>
      </form>

      {items.length === 0 ? (
        <Panel>
          <EmptyState
            title="Belum ada checklist"
            description="Tambahkan daftar aktivitas untuk melacak progres otomatis."
          />
        </Panel>
      ) : (
        <Panel className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
          {items.map((item) => (
            <label
              key={item.id}
              className="flex items-center gap-3 p-4 hover:bg-[#F9FAFB] dark:hover:bg-[#191C21] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={item.isDone}
                onChange={(e) => toggleChecklist(item.id, taskId, e.target.checked)}
                className="w-4.5 h-4.5 accent-[#C80405] rounded cursor-pointer"
              />
              <span className={`text-sm ${item.isDone ? 'line-through text-[#6B7280]' : ''}`}>
                {item.title}
              </span>
            </label>
          ))}
        </Panel>
      )}
    </div>
  );
};
