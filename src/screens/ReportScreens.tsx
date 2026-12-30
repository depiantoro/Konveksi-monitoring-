import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  FileText,
  QrCode,
  Upload,
} from 'lucide-react';
import type { AppScreen } from '../components/AppShell';
import {
  AttachmentRow,
  BadgeTone,
  EmptyState,
  FieldNote,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusLabel,
  TextAreaField,
  TextField,
} from '../components/ui';
import {
  REPORT_METHOD_LABELS,
  REPORT_STATUS_LABELS,
  ReportMethod,
  ReportStatus,
  SYNC_STATUS_LABELS,
  SyncStatus,
} from '../core/enums';
import { formatDateTime } from '../core/idGenerator';
import { fileToDataUrl } from '../core/imageHelper';
import type { PendingOcrPayload } from '../core/models';
import { mapTextToDraft, recognizeImageText } from '../core/ocrFieldMapper';
import { hasPermission, Permission } from '../core/permissionEngine';
import { useWorkflow } from '../core/store';

function reportTone(status: string): BadgeTone {
  if (status === ReportStatus.APPROVED) return 'success';
  if (status === ReportStatus.REVISION_REQUIRED) return 'danger';
  if (status === ReportStatus.SUBMITTED) return 'warning';
  return 'neutral';
}

// REPORT-LIST
export const ReportListScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const { db } = useWorkflow();
  if (!db) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
          Pilih metode: Formulir manual, Foto bukti, atau OCR dokumen cetak.
        </p>
        <div className="flex flex-wrap gap-2">
          <PrimaryButton
            icon={<FileText className="w-4 h-4" />}
            onClick={() => navigate({ name: 'REPORT_FORM' })}
          >
            Formulir
          </PrimaryButton>
          <SecondaryButton
            icon={<Camera className="w-4 h-4" />}
            onClick={() => navigate({ name: 'REPORT_CAMERA' })}
          >
            Foto
          </SecondaryButton>
          <SecondaryButton
            icon={<QrCode className="w-4 h-4" />}
            onClick={() => navigate({ name: 'REPORT_OCR_SCAN' })}
          >
            OCR
          </SecondaryButton>
        </div>
      </div>

      {db.reports.length === 0 ? (
        <Panel>
          <EmptyState
            title="Belum ada laporan"
            description="Gunakan Formulir, Foto, atau OCR di atas untuk mengirim laporan pertama."
          />
        </Panel>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {db.reports.map((r) => {
            const deptName = db.departments.find((d) => d.id === r.departmentId)?.name ?? 'Umum';
            return (
              <Panel
                key={r.id}
                className="p-5 hover:border-[#C80405]/50 dark:hover:border-[#FF4D4F]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => navigate({ name: 'REPORT_DETAIL', reportId: r.id })}
                  className="w-full text-left space-y-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#C80405] dark:text-[#FF4D4F]">
                      {r.reportNumber}
                    </span>
                    <StatusLabel
                      label={REPORT_STATUS_LABELS[r.status as ReportStatus] ?? r.status}
                      tone={reportTone(r.status)}
                    />
                  </div>
                  <h3 className="text-base font-semibold line-clamp-2">{r.activitySummary}</h3>
                  <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    {r.authorName} · {deptName} · {REPORT_METHOD_LABELS[r.method as ReportMethod] ?? r.method}
                  </p>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] pt-2 border-t border-[#E5E7EB] dark:border-[#262A31]">
                    <span>v{r.version} · {formatDateTime(r.createdAt)}</span>
                    <span>{SYNC_STATUS_LABELS[r.syncStatus as SyncStatus] ?? r.syncStatus}</span>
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

// REPORT-01: Form Laporan Manual
export const ReportFormScreen: React.FC<{
  attachedPhotoDataUrl?: string;
  attachedPhotoName?: string;
  taskId?: string;
  navigate: (s: AppScreen) => void;
}> = ({ attachedPhotoDataUrl, attachedPhotoName, taskId, navigate }) => {
  const { db, submitReport } = useWorkflow();
  const [departmentId, setDepartmentId] = useState(db?.departments[0]?.id ?? '');
  const [activity, setActivity] = useState('');
  const [quantity, setQuantity] = useState('');
  const [obstacle, setObstacle] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!db) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const method = attachedPhotoDataUrl ? ReportMethod.PHOTO : ReportMethod.FORM;
    const res = submitReport({
      departmentId: departmentId || db.departments[0]?.id || '',
      taskId: taskId ?? null,
      method,
      activitySummary: activity,
      outputQuantity: quantity,
      obstacleNote: obstacle,
      extraNote: note,
      attachmentLocalPath: attachedPhotoDataUrl ?? null,
      attachmentFileName: attachedPhotoName ?? null,
    });
    if (res.ok && res.data) {
      navigate({ name: 'REPORT_DETAIL', reportId: res.data.id });
    } else {
      setError(res.error ?? 'Gagal menyimpan laporan.');
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'REPORT_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Laporan</span>
      </button>

      <Panel className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {attachedPhotoName && (
            <AttachmentRow
              fileName={attachedPhotoName}
              subtitle="Foto bukti tersimpan lokal & terkunci"
              imageUrl={attachedPhotoDataUrl}
            />
          )}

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

          <TextAreaField
            label="Aktivitas yang dilakukan *"
            rows={3}
            value={activity}
            onChange={(e) => {
              setActivity(e.target.value);
              setError(null);
            }}
            placeholder="Jelaskan hasil pekerjaan atau pemeriksaan hari ini..."
          />
          <TextField
            label="Jumlah hasil pekerjaan (opsional)"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="cth: 120 unit"
          />
          <TextField
            label="Kendala (jika ada)"
            value={obstacle}
            onChange={(e) => setObstacle(e.target.value)}
            placeholder="Kosongkan bila tidak ada kendala"
          />
          <TextField
            label="Catatan tambahan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {error && <FieldNote tone="danger" text={error} />}

          <PrimaryButton type="submit" className="w-full">
            Kirim Laporan (Offline-First)
          </PrimaryButton>
        </form>
      </Panel>
    </div>
  );
};

// REPORT-02: Kamera Laporan
export const ReportCameraScreen: React.FC<{ navigate: (s: AppScreen) => void }> = ({ navigate }) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file, 1024, 0.78);
      navigate({
        name: 'REPORT_FORM',
        attachedPhotoDataUrl: dataUrl,
        attachedPhotoName: file.name || `bukti_${Date.now()}.jpg`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengambil foto.');
    }
  };

  return (
    <div className="space-y-5 max-w-xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'REPORT_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      <Panel className="p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#ECEEF2] dark:bg-[#1F2227] flex items-center justify-center mx-auto">
          <Camera className="w-7 h-7 text-[#111315] dark:text-[#F3F4F6]" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Kamera Laporan</h2>
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] mt-1">
            Ambil foto bukti pekerjaan menggunakan kamera perangkat atau unggah dari galeri.
          </p>
        </div>

        {error && <FieldNote tone="danger" text={error} />}

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFile}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />

        <div className="space-y-2.5">
          <PrimaryButton
            icon={<Camera className="w-4 h-4" />}
            onClick={() => cameraRef.current?.click()}
            className="w-full"
          >
            Buka Kamera
          </PrimaryButton>
          <SecondaryButton
            icon={<Upload className="w-4 h-4" />}
            onClick={() => fileRef.current?.click()}
            className="w-full"
          >
            Pilih dari Galeri
          </SecondaryButton>
        </div>
      </Panel>
    </div>
  );
};

// REPORT-03: OCR Scanner
const OCR_DOCUMENT_TYPES = [
  'Surat Jalan',
  'Surat Penerimaan Barang',
  'Laporan Pekerjaan',
  'Form Stok',
];

export const ReportOcrScannerScreen: React.FC<{
  onOcrReady: (payload: PendingOcrPayload) => void;
  navigate: (s: AppScreen) => void;
}> = ({ onOcrReady, navigate }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [docType, setDocType] = useState(OCR_DOCUMENT_TYPES[0]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [manualText, setManualText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setProgress(0);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 1280, 0.82);
      const draft = await recognizeImageText(dataUrl, setProgress);
      onOcrReady({
        imageDataUrl: dataUrl,
        fileName: `${docType.toLowerCase().replace(/\s+/g, '_')}_${file.name}`,
        draft,
      });
      navigate({ name: 'REPORT_OCR_REVIEW' });
    } catch (err) {
      setError(
        err instanceof Error
          ? `Gagal membaca teks otomatis: ${err.message}. Anda dapat menempelkan teks dokumen di bawah.`
          : 'Gagal membaca teks dokumen.'
      );
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const handleManualParse = () => {
    const draft = mapTextToDraft(manualText);
    onOcrReady({
      imageDataUrl: '',
      fileName: `${docType.toLowerCase().replace(/\s+/g, '_')}_manual.txt`,
      draft,
    });
    navigate({ name: 'REPORT_OCR_REVIEW' });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'REPORT_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      <Panel className="p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold">OCR Scanner (Lokal)</h2>
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] mt-1">
            Gunakan foto dokumen cetak yang jelas. Pemrosesan berjalan di perangkat menggunakan OCR lokal. Hasil selalu wajib diperiksa manual sebelum dikirim.
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
            Jenis Dokumen Target
          </span>
          <div className="flex flex-wrap gap-2">
            {OCR_DOCUMENT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDocType(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  docType === t
                    ? 'bg-[#111315] text-white border-[#111315] dark:bg-[#F3F4F6] dark:text-[#111315] dark:border-[#F3F4F6]'
                    : 'border-[#D1D5DB] dark:border-[#32363E] hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleImageFile}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageFile}
        />

        <div className="flex flex-col sm:flex-row gap-2.5">
          <PrimaryButton
            disabled={processing}
            icon={<Camera className="w-4 h-4" />}
            onClick={() => cameraRef.current?.click()}
            className="flex-1"
          >
            Ambil Foto Lembar Kerja
          </PrimaryButton>
          <SecondaryButton
            disabled={processing}
            icon={<Upload className="w-4 h-4" />}
            onClick={() => fileRef.current?.click()}
            className="flex-1"
          >
            Pilih dari Galeri
          </SecondaryButton>
        </div>

        {processing && (
          <div className="space-y-2 p-4 rounded-xl bg-[#ECEEF2] dark:bg-[#1F2227]">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Membaca teks dokumen secara lokal...</span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white dark:bg-[#141619] overflow-hidden">
              <div
                className="h-full bg-[#C80405] dark:bg-[#FF4D4F] transition-all duration-150"
                style={{ width: `${Math.max(8, progress)}%` }}
              />
            </div>
          </div>
        )}

        {error && <FieldNote tone="danger" text={error} />}

        <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#262A31] space-y-3">
          <TextAreaField
            label="Alternatif: Tempel teks hasil baca dokumen cetak"
            rows={4}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={'Aktivitas: Pengecekan Batch #105\nJumlah: 95 unit\nKendala: Tidak ada\nCatatan: Siap kirim'}
          />
          <SecondaryButton
            disabled={!manualText.trim() || processing}
            onClick={handleManualParse}
            className="w-full"
          >
            Petakan Teks ke Formulir Review
          </SecondaryButton>
        </div>
      </Panel>
    </div>
  );
};

// REPORT-04: Pemeriksaan & Koreksi OCR
export const ReportOcrReviewScreen: React.FC<{
  payload: PendingOcrPayload | null;
  onClearPayload: () => void;
  navigate: (s: AppScreen) => void;
}> = ({ payload, onClearPayload, navigate }) => {
  const { db, submitReport } = useWorkflow();
  const [activity, setActivity] = useState(payload?.draft.activity ?? '');
  const [quantity, setQuantity] = useState(payload?.draft.quantity ?? '');
  const [obstacle, setObstacle] = useState(payload?.draft.obstacle ?? '');
  const [note, setNote] = useState(payload?.draft.extraNote ?? '');
  const [departmentId, setDepartmentId] = useState(db?.departments[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!db) return null;
  if (!payload) {
    return (
      <Panel>
        <EmptyState
          title="Belum ada hasil OCR"
          description="Silakan lakukan pemindaian dokumen terlebih dahulu."
          actionLabel="Buka OCR Scanner"
          onAction={() => navigate({ name: 'REPORT_OCR_SCAN' })}
        />
      </Panel>
    );
  }

  const warning =
    payload.draft.qualityWarning ?? 'Periksa setiap kolom sebelum menyimpan.';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitReport({
      departmentId: departmentId || db.departments[0]?.id || '',
      taskId: null,
      method: ReportMethod.OCR,
      activitySummary: activity,
      outputQuantity: quantity,
      obstacleNote: obstacle,
      extraNote: note,
      attachmentLocalPath: payload.imageDataUrl || null,
      attachmentFileName: payload.fileName,
      ocrRawText: payload.draft.rawText,
      ocrQualityWarning: payload.draft.qualityWarning,
    });
    if (res.ok && res.data) {
      onClearPayload();
      navigate({ name: 'REPORT_DETAIL', reportId: res.data.id });
    } else {
      setError(res.error ?? 'Gagal mengirim laporan.');
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'REPORT_OCR_SCAN' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Scanner</span>
      </button>

      <Panel className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <AttachmentRow
            fileName={payload.fileName}
            subtitle="Foto asli tetap disimpan sebagai bukti"
            imageUrl={payload.imageDataUrl || undefined}
          />
          <FieldNote tone="warning" text={warning} />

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

          <TextAreaField
            label="Aktivitas *"
            rows={2}
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            helper={warning}
          />
          <TextField
            label="Jumlah Hasil"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            helper="Koreksi angka jika hasil OCR berbeda."
          />
          <TextField
            label="Kendala"
            value={obstacle}
            onChange={(e) => setObstacle(e.target.value)}
            helper="Kosongkan bila tidak ada kendala."
          />
          <TextField
            label="Catatan Tambahan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {payload.draft.rawText && (
            <details className="rounded-xl bg-[#ECEEF2] dark:bg-[#1F2227] p-3">
              <summary className="text-xs font-semibold cursor-pointer">
                Lihat Teks Mentah OCR
              </summary>
              <pre className="mt-2 text-xs font-mono whitespace-pre-wrap text-[#374151] dark:text-[#D1D5DB]">
                {payload.draft.rawText}
              </pre>
            </details>
          )}

          {error && <FieldNote tone="danger" text={error} />}

          <PrimaryButton
            type="submit"
            icon={<CheckCircle2 className="w-4 h-4" />}
            className="w-full"
          >
            Konfirmasi &amp; Kirim Laporan
          </PrimaryButton>
        </form>
      </Panel>
    </div>
  );
};

// REPORT-05: Detail Laporan
export const ReportDetailScreen: React.FC<{
  reportId: string;
  navigate: (s: AppScreen) => void;
}> = ({ reportId, navigate }) => {
  const { db, session } = useWorkflow();
  if (!db || !session) return null;
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) {
    return (
      <Panel>
        <EmptyState
          title="Laporan tidak ditemukan"
          description="Data tidak tersedia."
          actionLabel="Kembali"
          onAction={() => navigate({ name: 'REPORT_LIST' })}
        />
      </Panel>
    );
  }

  const attachments = db.reportAttachments.filter((a) => a.reportId === report.id);
  const approvals = db.approvals.filter((a) => a.reportId === report.id);
  const deptName = db.departments.find((d) => d.id === report.departmentId)?.name ?? 'Umum';
  const canValidate =
    hasPermission(session.role, Permission.VALIDATE_REPORT) &&
    report.status !== ReportStatus.APPROVED;

  return (
    <div className="space-y-5 max-w-3xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'REPORT_LIST' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Daftar Laporan</span>
      </button>

      <Panel className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-mono font-bold text-[#C80405] dark:text-[#FF4D4F]">
            {report.reportNumber}
          </span>
          <StatusLabel
            label={REPORT_STATUS_LABELS[report.status as ReportStatus] ?? report.status}
            tone={reportTone(report.status)}
          />
        </div>
        <h2 className="text-xl font-bold">{report.activitySummary}</h2>

        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm pt-2 border-t border-[#E5E7EB] dark:border-[#262A31]">
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Pengirim &amp; Divisi</dt>
            <dd className="font-medium mt-0.5">{report.authorName} · {deptName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Metode</dt>
            <dd className="font-medium mt-0.5">
              {REPORT_METHOD_LABELS[report.method as ReportMethod] ?? report.method}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Jumlah Hasil</dt>
            <dd className="font-medium mt-0.5">{report.outputQuantity || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Kendala</dt>
            <dd className="font-medium mt-0.5">{report.obstacleNote || '-'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Catatan Tambahan</dt>
            <dd className="font-medium mt-0.5">{report.extraNote || '-'}</dd>
          </div>
        </dl>

        {report.revisionNote && (
          <FieldNote tone="danger" text={`Catatan Revisi: ${report.revisionNote}`} />
        )}

        <p className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] pt-2 border-t border-[#E5E7EB] dark:border-[#262A31]">
          Versi v{report.version} · Sinkronisasi:{' '}
          {SYNC_STATUS_LABELS[report.syncStatus as SyncStatus] ?? report.syncStatus} ·{' '}
          {formatDateTime(report.updatedAt)}
        </p>
      </Panel>

      {attachments.length > 0 && (
        <Panel className="p-6 space-y-3">
          <h3 className="text-base font-semibold">Bukti Terlampir</h3>
          <div className="space-y-2">
            {attachments.map((att) => (
              <AttachmentRow
                key={att.id}
                fileName={att.fileName}
                subtitle={att.isEvidenceLocked ? 'Bukti asli terkunci' : 'Lampiran'}
                imageUrl={att.localPath || undefined}
              />
            ))}
          </div>
        </Panel>
      )}

      {approvals.length > 0 && (
        <Panel className="p-6 space-y-3">
          <h3 className="text-base font-semibold">Riwayat Pemeriksaan</h3>
          <div className="divide-y divide-[#E5E7EB] dark:divide-[#262A31]">
            {approvals.map((ap) => (
              <div key={ap.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">{ap.reviewerName}</span>
                  <span className="font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                    {REPORT_STATUS_LABELS[ap.decision as ReportStatus] ?? ap.decision} ·{' '}
                    {formatDateTime(ap.reviewedAt)}
                  </span>
                </div>
                <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
                  {ap.note || 'Tanpa catatan.'}
                </p>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {canValidate && (
        <PrimaryButton
          onClick={() => navigate({ name: 'REPORT_APPROVAL', reportId: report.id })}
          className="w-full sm:w-auto"
        >
          Periksa / Validasi Laporan
        </PrimaryButton>
      )}
    </div>
  );
};

// REPORT-06: Persetujuan & Revisi Laporan
export const ReportApprovalScreen: React.FC<{
  reportId: string;
  navigate: (s: AppScreen) => void;
}> = ({ reportId, navigate }) => {
  const { db, reviewReport } = useWorkflow();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!db) return null;
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) return null;

  const handleDecision = (approve: boolean) => {
    const res = reviewReport(report.id, approve, note);
    if (res.ok) {
      navigate({ name: 'REPORT_DETAIL', reportId: report.id });
    } else {
      setError(res.error ?? 'Gagal menyimpan keputusan.');
    }
  };

  return (
    <div className="space-y-5 max-w-xl">
      <button
        type="button"
        onClick={() => navigate({ name: 'REPORT_DETAIL', reportId: report.id })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Detail Laporan</span>
      </button>

      <Panel className="p-6 space-y-4">
        <div>
          <span className="text-xs font-mono font-bold text-[#C80405] dark:text-[#FF4D4F]">
            {report.reportNumber}
          </span>
          <h2 className="text-lg font-bold mt-1">{report.activitySummary}</h2>
        </div>

        <TextAreaField
          label="Catatan pemeriksaan (wajib jika revisi)"
          rows={3}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setError(null);
          }}
        />

        {error && <FieldNote tone="danger" text={error} />}

        <div className="space-y-2.5">
          <PrimaryButton onClick={() => handleDecision(true)} className="w-full">
            Setujui &amp; Kunci Laporan
          </PrimaryButton>
          <SecondaryButton onClick={() => handleDecision(false)} className="w-full">
            Kembalikan untuk Revisi
          </SecondaryButton>
        </div>
      </Panel>
    </div>
  );
};
