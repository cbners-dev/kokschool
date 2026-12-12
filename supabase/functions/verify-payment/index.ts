// Supabase Edge Function: verify a Paystack payment and record it.
//
// The browser never sees the Paystack secret. After Paystack reports success
// client-side, the client calls this function with the reference. We verify the
// transaction with Paystack, confirm the amount/student belong to the signed-in
// family (or a staff recorder), then record the payment and update the
// student's feesPaid using the service role. The operation is idempotent on the
// Paystack reference.
//
// Secrets: PAYSTACK_SECRET_KEY (required for live verification)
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

async function resolvePaystackSecret(admin: ReturnType<typeof createClient>): Promise<{ secret: string; mode: 'test' | 'live' | 'env' } | null> {
  // Prefer portal-managed keys (Super Admin settings), fall back to env secret.
  try {
    const [{ data: publicRow }, { data: secretRow }] = await Promise.all([
      admin.from('documents').select('data').eq('collection', 'settings').eq('record_id', 'paymentPublicConfig').maybeSingle(),
      admin.from('documents').select('data').eq('collection', 'paymentSecrets').eq('record_id', 'paystack').maybeSingle(),
    ]);
    const mode = (publicRow?.data as { mode?: string } | null)?.mode === 'live' ? 'live' : 'test';
    const secrets = (secretRow?.data ?? {}) as { testSecretKey?: unknown; liveSecretKey?: unknown };
    const picked = mode === 'live' ? secrets.liveSecretKey : secrets.testSecretKey;
    const secret = typeof picked === 'string' ? picked.trim() : '';
    if (secret) return { secret, mode };
  } catch (error) {
    console.warn('payment config lookup failed, falling back to env', error);
  }
  if (ENV_PAYSTACK_SECRET_KEY) return { secret: ENV_PAYSTACK_SECRET_KEY, mode: 'env' };
  return null;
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

  const resolved = await resolvePaystackSecret(admin);
  if (!resolved) {
    return json({ error: 'payments_not_configured' }, 503);
  }

  let body: { reference?: unknown; studentId?: unknown; term?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const reference = asString(body.reference);
  const studentId = asString(body.studentId);
  const term = asString(body.term) || 'School Fees';
  if (!reference || !studentId || reference.length > 120 || studentId.length > 120) {
    return json({ error: 'bad_request' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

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

  // Verify with Paystack server-side.
  const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${resolved.secret}` },
  });
  const verifyPayload = await verifyRes.json().catch(() => null);
  const tx = verifyPayload?.data;
  if (!verifyRes.ok || !verifyPayload?.status || tx?.status !== 'success') {
    return json(
      { error: 'verification_failed', detail: verifyPayload?.message ?? 'Transaction not verified.' },
      402,
    );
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
  };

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

  // Recompute balance from recorded payments (source of truth) to stay
  // correct even when a previous attempt partially succeeded.
  const { data: paymentRows } = await admin
    .from('documents')
    .select('data')
    .eq('collection', 'payments')
    .contains('owner_ids', [studentId]);

  const paidTotal = (paymentRows ?? []).reduce((sum, row) => {
    const value = asNumber((row.data as { amount?: unknown } | null)?.amount);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
  const nextFeesPaid = Math.min(asNumber(student.feesTotal) || paidTotal, paidTotal);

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
