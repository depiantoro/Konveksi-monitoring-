import { createWorker } from 'tesseract.js';
import type { OcrMappedDraft } from './models';

/**
 * Pure parser mapping raw OCR lines to report fields.
 * Direct port of OcrFieldMapper in OcrTextRecognizer.kt.
 * Never auto-approves reports — user must inspect and confirm every field.
 */
export function mapTextToDraft(rawText: string): OcrMappedDraft {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      rawText: '',
      activity: '',
      quantity: '',
      obstacle: '',
      extraNote: '',
      qualityWarning: 'Tidak ada teks terbaca. Pastikan pencahayaan cukup dan dokumen cetak jelas.',
    };
  }

  const activity = findByKeyword(lines, ['aktivitas', 'pekerjaan', 'kegiatan', 'uraian']) ?? lines[0] ?? '';
  const quantity = findByKeyword(lines, ['jumlah', 'hasil', 'output', 'qty', 'unit', 'pcs']) ?? '';
  const obstacle = findByKeyword(lines, ['kendala', 'masalah', 'catatan kendala', 'hambatan']) ?? '';
  const extraNote = findByKeyword(lines, ['catatan', 'keterangan', 'note']) ?? '';

  let qualityWarning: string;
  if (rawText.length < 15) {
    qualityWarning = 'Teks sangat singkat — periksa ulang foto dokumen atau koreksi manual.';
  } else if (!quantity) {
    qualityWarning = 'Kolom jumlah hasil belum terdeteksi otomatis. Harap periksa manual.';
  } else {
    qualityWarning = 'Hasil OCR hanya draf (dokumen cetak). Wajib diperiksa sebelum dikirim.';
  }

  return {
    rawText,
    activity,
    quantity,
    obstacle,
    extraNote,
    qualityWarning,
  };
}

function findByKeyword(lines: string[], keywords: string[]): string | null {
  for (const line of lines) {
    const lower = line.toLowerCase();
    const hit = keywords.find((kw) => lower.includes(kw));
    if (!hit) continue;
    let value: string;
    if (line.includes(':')) {
      value = line.substring(line.indexOf(':') + 1).trim();
    } else {
      const regex = new RegExp(hit, 'i');
      value = line.replace(regex, '').trim();
    }
    if (value.length > 0) return value;
  }
  return null;
}

export async function recognizeImageText(
  imageDataUrl: string,
  onProgress?: (percent: number) => void
): Promise<OcrMappedDraft> {
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round((m.progress ?? 0) * 100));
      }
    },
  });
  try {
    const { data } = await worker.recognize(imageDataUrl);
    return mapTextToDraft(data.text ?? '');
  } finally {
    await worker.terminate();
  }
}
