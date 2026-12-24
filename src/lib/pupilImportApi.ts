import { supabase } from '@/lib/supabase';
import type { PupilRegisterParseResult } from '@/lib/pupilImport';

/** Sends a pupil register PDF to the server parser and returns its table rows. */
export async function parsePupilRegisterPdf(file: File): Promise<PupilRegisterParseResult> {
  const form = new FormData();
  form.append('file', file);

  const headers: Record<string, string> = {};
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // The server will explain if a valid session is required.
    }
  }

  let response: Response;
  try {
    response = await fetch('/api/portal/students/import', {
      method: 'POST',
      headers,
      body: form,
    });
  } catch {
    throw new Error('Could not reach the import service. Check your connection and try again.');
  }

  const data = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string; result?: PupilRegisterParseResult }
    | null;
  if (!response.ok || !data?.ok || !data.result) {
    throw new Error(data?.error ?? 'Could not read this PDF. Check the file and try again.');
  }
  return data.result;
}
