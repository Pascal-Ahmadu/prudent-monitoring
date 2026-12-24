/**
 * Evidence upload rules shared by the upload route and its tests: which
 * files are accepted, how big they may be, and how storage keys are built.
 */

import { EVIDENCE_ALLOWED_TYPES, EVIDENCE_MAX_BYTES } from '@/lib/app/contract';

export interface EvidenceCheck {
  ok: boolean;
  message?: string;
}

const EXT_BY_TYPE: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

export function checkEvidenceFile(file: { name: string; type: string; size: number }): EvidenceCheck {
  if (!file.name.trim()) return { ok: false, message: 'Choose a file to upload.' };
  if (!(EVIDENCE_ALLOWED_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, message: 'Only JPEG, PNG, WebP images and PDF documents are accepted.' };
  }
  if (file.size <= 0) return { ok: false, message: 'The file is empty.' };
  if (file.size > EVIDENCE_MAX_BYTES) return { ok: false, message: `Files must be ${Math.round(EVIDENCE_MAX_BYTES / 1024 / 1024)} MB or smaller.` };
  return { ok: true };
}

/** Opaque, collision-free key; the original name is kept on the Evidence row, not in the key. */
export function evidenceKey(reportId: string, contentType: string, random: string): string {
  const ext = EXT_BY_TYPE[contentType] ?? 'bin';
  return `evidence/${reportId}/${random}.${ext}`;
}

/** Strip anything that is not safe in a Content-Disposition filename. */
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ]+/g, '_').trim();
  return /[A-Za-z0-9]/.test(cleaned) ? cleaned.slice(0, 120) : 'evidence';
}
