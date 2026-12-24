import { supabase } from '@/lib/supabase';

/** Private Supabase Storage bucket holding fee-payment evidence. */
export const PAYMENT_EVIDENCE_BUCKET = 'payment-evidence';
export const PAYMENT_EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;

const EXTENSION_MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
};

const ALLOWED_MIME_TYPES = new Set(Object.values(EXTENSION_MIME_TYPES));

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function evidenceMimeType(file: File): string {
  const declared = (file.type || '').toLowerCase();
  if (ALLOWED_MIME_TYPES.has(declared)) return declared;
  return EXTENSION_MIME_TYPES[fileExtension(file.name)] ?? '';
}

function safeEvidenceFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'evidence';
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 120);
  return cleaned || 'evidence';
}

/** Validate a chosen evidence file before upload; returns a clear error or null. */
export function paymentEvidenceError(file: File | null | undefined): string | null {
  if (!file) return null;
  if (file.size <= 0) return 'The selected payment evidence file is empty.';
  if (file.size > PAYMENT_EVIDENCE_MAX_BYTES) {
    return `Payment evidence must be ${Math.round(PAYMENT_EVIDENCE_MAX_BYTES / 1024 / 1024)} MB or smaller.`;
  }
  if (!evidenceMimeType(file)) {
    return 'Upload payment evidence as a PDF, JPEG, PNG, WebP, GIF or HEIC file.';
  }
  return null;
}

export interface UploadedPaymentEvidence {
  name: string;
  path: string;
  mimeType: string;
  size: number;
}

/**
 * Upload evidence into the private bucket under `<studentId>/<reference>/`.
 * The bucket's RLS policies allow a family to write only under linked pupils
 * and finance staff to write under any pupil; the payment record keeps the
 * private path and the portal opens short-lived signed URLs on demand.
 */
export async function uploadPaymentEvidence(input: {
  file: File;
  studentId: string;
  reference: string;
}): Promise<UploadedPaymentEvidence> {
  if (!supabase) {
    throw new Error('Payment evidence uploads are not connected. Please contact the school office.');
  }
  const problem = paymentEvidenceError(input.file);
  if (problem) throw new Error(problem);

  const studentId = input.studentId.replace(/[^A-Za-z0-9_-]/g, '');
  const reference = input.reference.replace(/[^A-Za-z0-9_-]/g, '');
  if (!studentId || !reference) {
    throw new Error('Could not prepare the payment evidence upload.');
  }

  const filename = `${Date.now().toString(36)}-${safeEvidenceFilename(input.file.name)}`;
  const path = `${studentId}/${reference}/${filename}`;
  const mimeType = evidenceMimeType(input.file) || 'application/octet-stream';

  const { error } = await supabase.storage.from(PAYMENT_EVIDENCE_BUCKET).upload(path, input.file, {
    contentType: mimeType,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) {
    console.warn('[payments] evidence upload failed:', error.message);
    if (/bucket|not found|row-level security|policy/i.test(error.message)) {
      throw new Error(
        'Payment evidence storage is not ready yet. Please contact the school office.',
      );
    }
    throw new Error('Could not upload the payment evidence. Check your connection and try again.');
  }

  return {
    name: input.file.name.slice(0, 200),
    path,
    mimeType,
    size: input.file.size,
  };
}

/** Open a private evidence file in a new tab with a short-lived signed URL. */
export async function openPaymentEvidence(path: string): Promise<void> {
  if (!supabase) throw new Error('Payment evidence storage is not connected.');
  const win = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  if (win) win.opener = null;
  try {
    const { data, error } = await supabase.storage
      .from(PAYMENT_EVIDENCE_BUCKET)
      .createSignedUrl(path, 300);
    if (error || !data?.signedUrl) {
      console.warn('[payments] evidence link failed:', error?.message ?? 'missing signed url');
      throw new Error('Could not open the payment evidence. You may not have access to this file.');
    }
    if (win) win.location.href = data.signedUrl;
    else window.location.assign(data.signedUrl);
  } catch (error) {
    win?.close();
    throw error;
  }
}
