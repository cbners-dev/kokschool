// Supabase Edge Function: verify a Paystack payment and record it.
//
// The browser never sees the Paystack secret. After Paystack reports success
// client-side, the client calls this function with the reference. We verify the
// transaction with Paystack, confirm the amount/student belong to the signed-in
// family (or a staff recorder), then record the payment and update the
// student's feesPaid using the service role. The operation is idempotent on the
// Paystack reference.
//
// Secrets: school-level keys in platform_school_keys (managed by the software
// owner under Paystack Setup), then legacy documents settings, then the
// optional PAYSTACK_SECRET_KEY environment secret.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ENV_PAYSTACK_SECRET_KEY = Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

type StudentDoc = {
  id: string;
  admissionNo?: string;
  firstName?: string;
  surname?: string;
  middleName?: string;
  division?: string;
  className?: string;
  guardianEmail?: string;
  feesTotal?: number;
  feesPaid?: number;
};

type PaymentDoc = {
  id: string;
  studentId: string;
  studentName: string;
  amount: number;
  method: string;
  reference: string;
  term: string;
  date: string;
  verifiedAt?: string;
  gateway?: string;
  categoryId?: string;
  categoryName?: string;
  evidenceName?: string;
  evidencePath?: string;
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : Number(value);
}

function isStaff(role: string): boolean {
  return [
    'SUPER_ADMIN',
    'ADMIN',
    'ADMIN_PRIMARY',
    'ADMIN_SECONDARY',
    'REGISTRAR',
    'ACCOUNTANT',
    'LIBRARIAN',
    'TEACHER',
  ].includes(role);
}

function canRecord(role: string): boolean {
  return ['SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'ACCOUNTANT'].includes(role);
}

type PaystackSecret = { secret: string; mode: 'test' | 'live' | 'env' };

type PlatformSchoolRow = {
  id?: unknown;
  name?: unknown;
  admin_email?: unknown;
  division?: unknown;
  paystack_mode?: unknown;
  active?: unknown;
};

function schoolServesDivision(school: PlatformSchoolRow, division: string): boolean {
  const value = String(school.division ?? '').toLowerCase();
  if (division === 'NURSERY_PRIMARY') {
    return (
      (value.includes('primary') || value.includes('nursery')) &&
      !value.includes('high') &&
      !value.includes('secondary')
    );
  }
  if (division === 'HIGH_SCHOOL') {
    return value.includes('high') || value.includes('secondary');
  }
  return false;
}

function isKokPlatformSchool(school: PlatformSchoolRow): boolean {
  const id = String(school.id ?? '');
  const email = String(school.admin_email ?? '').toLowerCase();
  const name = String(school.name ?? '').toLowerCase();
  return (
    email.endsWith('@kingofkings.sch.ng') ||
    id === 'ssch-kok-primary' ||
    id === 'ssch-kok-high' ||
    name.startsWith('king of kings')
  );
}

async function resolvePaystackSecrets(
  admin: ReturnType<typeof createClient>,
  division: string,
): Promise<PaystackSecret[]> {
  // Collect every plausible secret so a payment made just before a key or
  // mode change can still be verified instead of telling a debited family
  // "not found". The campus account for the pupil's division is tried first.
  const candidates: PaystackSecret[] = [];
  const add = (value: unknown, mode: PaystackSecret['mode']) => {
    const secret = typeof value === 'string' ? value.trim() : '';
    if (!secret || /demo/i.test(secret) || /^pk_/i.test(secret)) return;
    if (candidates.some((candidate) => candidate.secret === secret)) return;
    candidates.push({ secret, mode });
  };

  // 1. Campus Paystack accounts managed by the platform owner.
  try {
    const [{ data: schoolRows }, { data: keyRows }] = await Promise.all([
      admin.from('platform_schools').select('id, name, admin_email, division, paystack_mode, active').order('id'),
      admin.from('platform_school_keys').select('school_id, test_secret, live_secret'),
    ]);
    const schools = ((schoolRows ?? []) as PlatformSchoolRow[]).filter(isKokPlatformSchool);
    const keysBySchool = new Map<string, { test_secret?: unknown; live_secret?: unknown }>();
    for (const row of (keyRows ?? []) as Array<{ school_id?: unknown; test_secret?: unknown; live_secret?: unknown }>) {
      if (typeof row.school_id === 'string') keysBySchool.set(row.school_id, row);
    }
    const ordered = schools.filter((school) => schoolServesDivision(school, division));
    for (const school of ordered) {
      if (school.active === false) continue;
      const keys = keysBySchool.get(String(school.id ?? ''));
      if (!keys) continue;
      if (String(school.paystack_mode ?? '') === 'live') {
        add(keys.live_secret, 'live');
        add(keys.test_secret, 'test');
      } else {
        add(keys.test_secret, 'test');
        add(keys.live_secret, 'live');
      }
    }
  } catch (error) {
    console.warn('school payment config lookup failed', error);
  }

  // 2. Legacy school-level payment settings stored in documents.
  try {
    const [{ data: publicRow }, { data: secretRow }] = await Promise.all([
      admin.from('documents').select('data').eq('collection', 'settings').eq('record_id', 'paymentPublicConfig').maybeSingle(),
      admin.from('documents').select('data').eq('collection', 'paymentSecrets').eq('record_id', 'paystack').maybeSingle(),
    ]);
    const mode = (publicRow?.data as { mode?: string } | null)?.mode === 'live' ? 'live' : 'test';
    const secrets = (secretRow?.data ?? {}) as { testSecretKey?: unknown; liveSecretKey?: unknown };
    if (mode === 'live') {
      add(secrets.liveSecretKey, 'live');
      add(secrets.testSecretKey, 'test');
    } else {
      add(secrets.testSecretKey, 'test');
      add(secrets.liveSecretKey, 'live');
    }
  } catch (error) {
    console.warn('payment config lookup failed, falling back to env', error);
  }

  // 3. Build-time / project secret.
  add(ENV_PAYSTACK_SECRET_KEY, 'env');
  return candidates;
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'server_misconfigured' }, 500);
  }

  const authHeader = request.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return json({ error: 'unauthorized' }, 401);

  // Verify the caller with their own JWT (never trust the body alone).
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await callerClient.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'unauthorized' }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: {
    reference?: unknown;
    studentId?: unknown;
    term?: unknown;
    evidenceName?: unknown;
    evidencePath?: unknown;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const reference = asString(body.reference);
  const studentId = asString(body.studentId);
  const term = asString(body.term) || 'School Fees';
  const evidenceName = asString(body.evidenceName).slice(0, 200);
  const evidencePathInput = asString(body.evidencePath).slice(0, 400);
  if (!reference || !studentId || reference.length > 120 || studentId.length > 120) {
    return json({ error: 'bad_request' }, 400);
  }
  // Evidence must live under this pupil's folder in the private bucket:
  // <studentId>/<payment reference>/<filename>. Ignore anything else.
  const evidenceSegments = evidencePathInput ? evidencePathInput.split('/') : [];
  const evidencePath =
    evidenceSegments.length === 3 &&
    evidenceSegments[0] === studentId &&
    evidenceSegments.every(
      (segment) =>
        Boolean(segment) &&
        segment !== '.' &&
        segment !== '..' &&
        /^[A-Za-z0-9._-]+$/.test(segment),
    )
      ? evidencePathInput
      : '';

  // Caller profile decides who they are allowed to pay for.
  const { data: profile } = await admin
    .from('profiles')
    .select('role, division, linked_student_ids')
    .eq('id', user.id)
    .maybeSingle();
  const role = asString(profile?.role) || 'STUDENT';
  const linked = Array.isArray(profile?.linked_student_ids)
    ? (profile.linked_student_ids as unknown[]).filter((id): id is string => typeof id === 'string')
    : [];

  const { data: studentRow, error: studentRowError } = await admin
    .from('documents')
    .select('record_id, division, data')
    .eq('collection', 'students')
    .eq('record_id', studentId)
    .maybeSingle();
  if (studentRowError || !studentRow) return json({ error: 'student_not_found' }, 404);

  const student = (studentRow.data ?? {}) as StudentDoc;
  const canPayAsFamily = linked.includes(studentId);
  const canPayAsStaff = isStaff(role) && canRecord(role);
  if (!canPayAsFamily && !canPayAsStaff) return json({ error: 'forbidden' }, 403);

  // Idempotency: a confirmed reference is never charged/recorded twice.
  const { data: existing } = await admin
    .from('documents')
    .select('data')
    .eq('collection', 'payments')
    .eq('record_id', reference)
    .maybeSingle();
  if (existing?.data) {
    return json({ ok: true, alreadyRecorded: true, payment: existing.data });
  }

  // Resolve the campus Paystack secrets that apply to this pupil's division
  // (Owner -> Paystack Setup -> School Paystack accounts), plus legacy/env
  // fallbacks.
  const studentDivision = asString(student.division) || asString(studentRow.division);
  const paystackSecrets = await resolvePaystackSecrets(admin, studentDivision);
  if (paystackSecrets.length === 0) {
    return json({ error: 'payments_not_configured' }, 503);
  }

  // Verify with Paystack server-side. Try every configured secret so a payment
  // made with a previous/alternate key can still be recovered.
  let verifyPayload: { data?: Record<string, unknown>; message?: string; status?: boolean } | null = null;
  let lastDetail = 'Transaction not verified.';
  try {
    for (const candidate of paystackSecrets) {
      const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
        headers: { Authorization: `Bearer ${candidate.secret}` },
      });
      const payload = await verifyRes.json().catch(() => null) as typeof verifyPayload;
      const tx = payload?.data;
      if (verifyRes.ok && payload?.status && tx?.status === 'success') {
        verifyPayload = payload;
        break;
      }
      lastDetail = payload?.message ?? lastDetail;
    }
  } catch (error) {
    console.error('paystack verification failed', error);
    return json(
      { error: 'paystack_unavailable', detail: 'Could not reach Paystack. Please retry with the same reference.' },
      502,
    );
  }

  const tx = verifyPayload?.data;
  if (!tx || tx.status !== 'success') {
    return json({ error: 'verification_failed', detail: lastDetail }, 402);
  }

  // Amount is in kobo.
  const amountNaira = Math.round(Number(tx.amount) / 100);
  if (!Number.isFinite(amountNaira) || amountNaira <= 0) {
    return json({ error: 'invalid_amount' }, 400);
  }
  if (String(tx.currency ?? 'NGN').toUpperCase() !== 'NGN') {
    return json({ error: 'invalid_currency' }, 400);
  }

  // If the transaction carried metadata, make sure it matches this student.
  const metaStudent = asString(tx.metadata?.studentId ?? tx.metadata?.student_id);
  if (metaStudent && metaStudent !== studentId) {
    return json({ error: 'student_mismatch' }, 400);
  }

  const paidAt = asString(tx.paid_at) || new Date().toISOString();
  const date = paidAt.slice(0, 10);
  const studentName =
    [student.firstName, student.middleName, student.surname].filter(Boolean).join(' ').trim() ||
    asString(tx.metadata?.studentName) ||
    studentId;

  const payment: PaymentDoc = {
    id: reference,
    studentId,
    studentName,
    amount: amountNaira,
    method: 'Paystack',
    reference,
    term,
    date,
    verifiedAt: new Date().toISOString(),
    gateway: 'paystack',
    ...(evidenceName ? { evidenceName } : {}),
    ...(evidencePath ? { evidencePath } : {}),
  };

  // Tag the receipt with the tuition category for this division so the
  // collection analysis can attribute online payments to the right category.
  const { data: categoryRows } = await admin
    .from('documents')
    .select('data')
    .eq('collection', 'feeCategories');
  const categories = (categoryRows ?? []).map(
    (row) =>
      (row.data ?? {}) as {
        id?: unknown;
        name?: unknown;
        type?: unknown;
        division?: unknown;
        isActive?: unknown;
      },
  );
  const tuition = categories.find(
    (category) =>
      category.isActive !== false &&
      category.type === 'tuition' &&
      typeof category.id === 'string' &&
      (!category.division || category.division === (student.division ?? studentRow.division)),
  );
  if (tuition) {
    payment.categoryId = asString(tuition.id);
    payment.categoryName = asString(tuition.name);
  }

  const { error: payInsertError } = await admin.from('documents').upsert(
    {
      collection: 'payments',
      record_id: reference,
      division: studentRow.division ?? student.division ?? null,
      owner_ids: [studentId],
      data: payment,
    },
    { onConflict: 'collection,record_id' },
  );
  if (payInsertError) {
    console.error('payment insert failed', payInsertError.message);
    return json({ error: 'record_failed' }, 500);
  }

  // Add the verified amount to the student's running total. The reference
  // check above makes this idempotent, and carrying the existing figure keeps
  // any opening balance that predates the payment ledger.
  const previousPaid = asNumber(student.feesPaid);
  const nextFeesPaid = (Number.isFinite(previousPaid) ? previousPaid : 0) + amountNaira;

  const nextStudent: StudentDoc = { ...student, id: student.id || studentId, feesPaid: nextFeesPaid };
  const { error: studentUpdateError } = await admin
    .from('documents')
    .update({ data: nextStudent, owner_ids: [studentId] })
    .eq('collection', 'students')
    .eq('record_id', studentId);
  if (studentUpdateError) {
    // Payment is recorded (idempotent) so the money is not lost; the balance
    // can be reconciled from payments.
    console.error('student balance update failed', studentUpdateError.message);
  }

  return json({
    ok: true,
    payment,
    student: { id: studentId, feesPaid: nextStudent.feesPaid, feesTotal: nextStudent.feesTotal ?? null },
  });
});
