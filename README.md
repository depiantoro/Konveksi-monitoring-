# Saputra Group — Workforce & Operations Management (React)

Aplikasi web **React + TypeScript + Vite + Tailwind CSS** hasil penulisan ulang dari repositori Android `depiantoro/saputra-group-workflow-android`.

## Akun Uji Lokal (PBKDF2-HMAC-SHA256)

Kata sandi untuk seluruh akun demo lokal: `demo1234`.

- **Owner:** `owner@workflow.local`
- **Admin:** `admin@workflow.local`
- **Supervisor:** `supervisor@workflow.local`
- **Karyawan:** `karyawan@workflow.local`

## Fitur yang Diporting

- **Autentikasi & RBAC 4 Peran:** Splash, Login (PBKDF2 Web Crypto API), Pemulihan Akun, expiry sesi 12 jam, dan audit trail login/logout.
- **Dashboard Berbasis Peran (`DASH-01..04`):** Ringkasan KPI, progres operasional, filter divisi, ringkasan upah khusus Owner, dan aktivitas terbaru.
- **Manajemen Tugas (`TASK-01..05`):** Daftar, filter status & pencarian, detail, tambah tugas, unggah gambar khusus Owner, penugasan tim, dan checklist progres otomatis.
- **Tim, Karyawan & Upah (`TEAM-01..04`, `PAYROLL-01`):** Daftar & detail karyawan (masking nomor ID untuk non-Admin/Owner), tambah/edit biodata & foto, struktur divisi, serta kalkulator upah otomatis per tugas selesai (khusus Owner).
- **Laporan & OCR (`REPORT-LIST`, `REPORT-01..06`):** Formulir manual, foto bukti, OCR scanner dokumen cetak (`tesseract.js` lokal + fallback teks manual) dengan dukungan template Surat Jalan, Surat Penerimaan Barang, Laporan Pekerjaan, dan Form Stok, review wajib sebelum kirim, serta persetujuan/revisi laporan terkunci.
- **Analitik & Proyeksi Baseline Lokal (`ANALYTIC-01`):** Tingkat penyelesaian tugas, persetujuan laporan, serta proyeksi operasional baseline per divisi.
- **Sistem (`NOTIF-01`, `SET-01..02`, `SYNC-01`, `AUDIT-01`):** Notifikasi, tema Light/Dark, ekspor backup lokal JSON (tanpa hash kata sandi), daftar hak akses, antrean outbox sinkronisasi offline-first, dan audit log.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Aplikasi berjalan di port `3000`.
