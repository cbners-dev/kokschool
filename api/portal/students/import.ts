import { createClient } from '@supabase/supabase-js';
import { parsePupilRegisterPdf } from '../../../src/lib/pupilPdf.js';

export const config = { runtime: 'nodejs' };

const MAX_PDF_BYTES = 8 * 1024 * 1024;

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function POST(request: Request) {
  try {
    // Parsing is stateless, but when Supabase Auth is configured require a
    // signed-in portal user so the upload endpoint cannot be used anonymously.
    // The KOK Vercel project stores the public Supabase settings under the
    // VITE_ names used by the browser build; non-prefixed names are accepted
    // too for server-only deployments.
    const supabaseUrl = (
      process.env.VITE_SUPABASE_URL ??
      process.env.SUPABASE_URL ??
      ''
    ).trim();
    const supabaseAnonKey = (
      process.env.VITE_SUPABASE_ANON_KEY ??
      process.env.SUPABASE_ANON_KEY ??
      ''
    ).trim();
    if (supabaseUrl && supabaseAnonKey) {
      const authorization = request.headers.get('authorization') ?? '';
      const token = /^bearer\s+/i.test(authorization)
        ? authorization.replace(/^bearer\s+/i, '').trim()
        : '';
      if (!token) {
        return json({ ok: false, error: 'Sign in again to import pupils.' }, 401);
      }
      const client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) {
        return json(
          { ok: false, error: 'Your session has expired. Sign in again to import pupils.' },
          401,
        );
      }
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return json({ ok: false, error: 'Attach the pupil register PDF to import.' }, 400);
    }
    if (file.size === 0) {
      return json({ ok: false, error: 'The selected PDF is empty.' }, 400);
    }
    if (file.size > MAX_PDF_BYTES) {
      return json({ ok: false, error: 'The PDF must be 8 MB or smaller.' }, 413);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length < 5 || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return json({ ok: false, error: 'Only PDF files can be imported.' }, 415);
    }

    const result = parsePupilRegisterPdf(bytes);
    if (result.pupils.length === 0) {
      return json(
        {
          ok: false,
          error:
            result.warnings[0] ??
            'No pupils were found in this PDF. Check that it contains a pupil register table.',
          result,
        },
        422,
      );
    }
    return json({ ok: true, result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Could not read this PDF. Check the file and try again.';
    return json({ ok: false, error: message }, 400);
  }
}
