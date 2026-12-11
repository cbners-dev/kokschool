#!/usr/bin/env node
/**
 * End-to-end check of the Supabase auth + Row Level Security model.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://xxxx.supabase.co"
 *   $env:SUPABASE_ANON_KEY="eyJ..."
 *   node scripts/verify-supabase.mjs
 *
 * Uses only the public anon key, exactly like the browser app. The script
 * creates a few clearly-named test rows and removes them again at the end.
 */
import { createClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Fall back to the local env files so `npm run db:verify` works without
// exporting the two variables by hand.
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const env = {};
  for (const file of ['.env.local', '.env']) {
    try {
      const content = await readFile(join(root, file), 'utf8');
      for (const line of content.split('\n')) {
        const match = line.match(/^([A-Za-z_]+)=(.*?)\r?$/);
        if (match) env[match[1]] = match[2].trim();
      }
    } catch {}
  }
  process.env.SUPABASE_URL ??= env.VITE_SUPABASE_URL;
  process.env.SUPABASE_ANON_KEY ??= env.VITE_SUPABASE_ANON_KEY;
}

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  console.error('Set SUPABASE_URL and SUPABASE_ANON_KEY first.');
  process.exit(1);
}

const password = 'kok1234';
const stamp = Date.now();
const results = [];

function check(name, passed, detail = '') {
  results.push({ name, passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function client() {
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function signIn(email) {
  const supabase = client();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in ${email}: ${error.message}`);
  return supabase;
}

const COLUMNS = 'collection, record_id, division, owner_ids, data';

function row(collection, recordId, division, data, ownerIds = []) {
  return { collection, record_id: recordId, division, owner_ids: ownerIds, data };
}

const created = [];

try {
  /* ------------------------------- anonymous ------------------------------- */
  {
    const anon = client();
    const { data, error } = await anon.from('documents').select('record_id').limit(5);
    check('anonymous cannot read school documents', Boolean(error) || (data ?? []).length === 0, error?.message ?? `${data?.length ?? 0} rows`);

    const { error: blocked } = await anon
      .from('documents')
      .insert(row('announcements', `verify-anon-ann-${stamp}`, 'ALL', { id: 'x', title: 'XSS test' }));
    check('anonymous cannot write announcements', Boolean(blocked), blocked?.message ?? 'no error');

    const recordId = `verify-app-${stamp}`;
    const { error: appError } = await anon.from('documents').insert(
      row('applications', recordId, 'NURSERY_PRIMARY', {
        id: recordId,
        reference: `VERIFY-${stamp}`,
        surname: 'Verification',
        firstName: 'Test',
        division: 'NURSERY_PRIMARY',
        classApplyingFor: 'Primary 1',
        status: 'Pending',
      }),
    );
    check('anonymous can submit an admission application', !appError, appError?.message ?? 'inserted');
    if (!appError) created.push(['applications', recordId]);

    const { error: usageRead } = await anon.from('tutor_usage').select('user_id').limit(1);
    check('anonymous cannot read tutor usage', Boolean(usageRead), usageRead?.message ?? 'no error');

    const { error: usageRpc } = await anon.rpc('consume_tutor_question', { max_per_day: 12 });
    check('anonymous cannot call the tutor limit function', Boolean(usageRpc), usageRpc?.message ?? 'no error');
  }

  /* --------------------------------- parent -------------------------------- */
  {
    const parent = await signIn('parent@kingofkings.sch.ng');

    const { data: profiles } = await parent.from('profiles').select('id, email');
    check('parent sees only their own profile', (profiles ?? []).length === 1 && profiles?.[0]?.email === 'parent@kingofkings.sch.ng', `${profiles?.length ?? 0} profiles`);

    const me = profiles?.[0];
    if (me) {
      const { error: roleError } = await parent.from('profiles').update({ role: 'SUPER_ADMIN' }).eq('id', me.id);
      const { data: afterRole } = await parent.from('profiles').select('role').eq('id', me.id).single();
      check(
        'parent cannot promote themselves to admin',
        Boolean(roleError) && afterRole?.role === 'PARENT',
        roleError?.message ?? `role is ${afterRole?.role}`,
      );
    }

    const { data: students } = await parent.from('documents').select('record_id').eq('collection', 'students');
    const studentIds = (students ?? []).map((r) => r.record_id).sort();
    check(
      'parent sees only their two linked children',
      studentIds.length === 2 && studentIds.includes('kok-1002') && studentIds.includes('kok-1008'),
      studentIds.join(', '),
    );

    const { data: payments } = await parent.from('documents').select('owner_ids').eq('collection', 'payments');
    const linked = new Set(['kok-1002', 'kok-1008']);
    const paymentLeak = (payments ?? []).some((r) => (r.owner_ids ?? []).some((id) => !linked.has(id)));
    check('parent fee records stay within linked children', Boolean(payments?.length) && !paymentLeak, `${payments?.length ?? 0} payments`);

    const { data: announcements } = await parent.from('documents').select('record_id').eq('collection', 'announcements');
    check('parent sees division-appropriate announcements', (announcements ?? []).length > 0, `${announcements?.length ?? 0} announcements`);

    const { data: results } = await parent.from('documents').select('owner_ids').eq('collection', 'results');
    const resultLeak = (results ?? []).some((r) => (r.owner_ids ?? []).some((id) => !linked.has(id)));
    check('parent sees only linked children results', !resultLeak, `${results?.length ?? 0} results`);

    const goodId = `verify-points-good-${stamp}`;
    const { error: goodError } = await parent.from('documents').insert(
      row('pointEntries', goodId, 'HIGH_SCHOOL', {
        id: goodId,
        studentId: 'kok-1002',
        points: 1,
        reason: 'RLS verification',
        category: 'Admin',
        date: new Date().toISOString().slice(0, 10),
      }, ['kok-1002']),
    );
    check('parent can record a linked child activity', !goodError, goodError?.message ?? 'inserted');
    if (!goodError) created.push(['pointEntries', goodId]);

    const badId = `verify-points-bad-${stamp}`;
    const { error: badError } = await parent.from('documents').insert(
      row('pointEntries', badId, 'HIGH_SCHOOL', {
        id: badId,
        studentId: 'kok-1013',
        points: 999,
        reason: 'Should be blocked',
        category: 'Admin',
        date: new Date().toISOString().slice(0, 10),
      }, ['kok-1013']),
    );
    check('parent cannot write to an unrelated student', Boolean(badError), badError?.message ?? 'no error');
    if (!badError) created.push(['pointEntries', badId]);

    const mismatchId = `verify-mismatch-${stamp}`;
    const { error: mismatchError } = await parent.from('documents').insert(
      row('pointEntries', mismatchId, 'HIGH_SCHOOL', {
        id: mismatchId,
        studentId: 'kok-1013',
        points: 1,
        reason: 'Owner mismatch',
        category: 'Admin',
        date: new Date().toISOString().slice(0, 10),
      }, ['kok-1002']),
    );
    check(
      'owner list must match the student named in the payload',
      Boolean(mismatchError),
      mismatchError?.message ?? 'no error',
    );
    if (!mismatchError) created.push(['pointEntries', mismatchId]);

    const { data: studentRow } = await parent
      .from('documents')
      .select('data')
      .eq('collection', 'students')
      .eq('record_id', 'kok-1002')
      .single();
    const before = studentRow?.data?.firstName;
    await parent
      .from('documents')
      .update({ data: { ...studentRow?.data, firstName: 'Tampered' } })
      .eq('collection', 'students')
      .eq('record_id', 'kok-1002');
    const { data: afterRow } = await parent
      .from('documents')
      .select('data')
      .eq('collection', 'students')
      .eq('record_id', 'kok-1002')
      .single();
    check('parent cannot edit a student record', afterRow?.data?.firstName === before, `still ${before}`);

    const { data: reward } = await parent.from('documents').select('record_id, data').eq('collection', 'rewards').limit(1).single();
    if (reward) {
      const originalStock = reward.data.stock;
      const { error: rewardError } = await parent
        .from('documents')
        .update({ data: { ...reward.data, stock: Math.max(0, originalStock - 1) } })
        .eq('collection', 'rewards')
        .eq('record_id', reward.record_id);
      const { data: changed } = await parent
        .from('documents')
        .select('data')
        .eq('collection', 'rewards')
        .eq('record_id', reward.record_id)
        .single();
      check(
        'parent can redeem a reward (stock only)',
        !rewardError && changed?.data?.stock === Math.max(0, originalStock - 1),
        rewardError?.message ?? `stock ${originalStock} -> ${changed?.data?.stock}`,
      );
      await parent
        .from('documents')
        .update({ data: { ...reward.data, stock: originalStock } })
        .eq('collection', 'rewards')
        .eq('record_id', reward.record_id);
    }

    const { error: tamperReward } = await parent
      .from('documents')
      .update({ data: { ...(reward?.data ?? {}), cost: 0, stock: 99 } })
      .eq('collection', 'rewards')
      .eq('record_id', reward?.record_id ?? 'none');
    check('parent cannot change reward price', Boolean(tamperReward), tamperReward?.message ?? 'no error');
  }

  /* --------------------------------- student ------------------------------- */
  {
    const student = await signIn('student@kingofkings.sch.ng');
    const { data: results } = await student.from('documents').select('owner_ids').eq('collection', 'results');
    const own = (results ?? []).every((r) => (r.owner_ids ?? []).includes('kok-1002'));
    check('student sees only their own results', (results ?? []).length > 0 && own, `${results?.length ?? 0} results`);

    const { data: profiles } = await student.from('profiles').select('email');
    check('student cannot list staff profiles', (profiles ?? []).length === 1, `${profiles?.length ?? 0} profiles`);

    const { error: staffWrite } = await student.from('documents').insert(
      row('announcements', `verify-student-ann-${stamp}`, 'HIGH_SCHOOL', { id: 'x', title: 'Nope' }),
    );
    check('student cannot publish announcements', Boolean(staffWrite), staffWrite?.message ?? 'no error');
  }

  /* --------------------------------- teacher ------------------------------- */
  {
    const teacher = await signIn('teacher@kingofkings.sch.ng');
    const { data: students } = await teacher.from('documents').select('division').eq('collection', 'students');
    const divisions = new Set((students ?? []).map((r) => r.division));
    check(
      'teacher is restricted to their division',
      divisions.size > 0 && [...divisions].every((d) => d === 'HIGH_SCHOOL' || d === 'ALL'),
      [...divisions].join(', '),
    );

    const allowedId = `verify-teacher-ann-${stamp}`;
    const { error: allowed } = await teacher.from('documents').insert(
      row('announcements', allowedId, 'HIGH_SCHOOL', {
        id: allowedId,
        title: 'Verification notice',
        body: 'Created by the RLS test suite.',
        audience: 'Everyone',
        division: 'HIGH_SCHOOL',
        date: new Date().toISOString().slice(0, 10),
        author: 'Verification',
      }),
    );
    check('teacher can publish within their division', !allowed, allowed?.message ?? 'inserted');
    if (!allowed) created.push(['announcements', allowedId]);

    const deniedId = `verify-teacher-ann-bad-${stamp}`;
    const { error: denied } = await teacher.from('documents').insert(
      row('announcements', deniedId, 'NURSERY_PRIMARY', {
        id: deniedId,
        title: 'Wrong division',
        body: 'Should be blocked.',
        audience: 'Everyone',
        division: 'NURSERY_PRIMARY',
        date: new Date().toISOString().slice(0, 10),
        author: 'Verification',
      }),
    );
    check('teacher cannot publish to another division', Boolean(denied), denied?.message ?? 'no error');
    if (!denied) created.push(['announcements', deniedId]);

    const { error: manageStudents } = await teacher.from('documents').insert(
      row('students', `verify-student-${stamp}`, 'HIGH_SCHOOL', { id: `verify-student-${stamp}`, firstName: 'X' }),
    );
    check('teacher cannot create student records', Boolean(manageStudents), manageStudents?.message ?? 'no error');
  }

  /* -------------------------- accountant / librarian ------------------------ */
  {
    const accountant = await signIn('accountant@kingofkings.sch.ng');
    const paymentId = `verify-pay-${stamp}`;
    const { error: payError } = await accountant.from('documents').insert(
      row('payments', paymentId, 'HIGH_SCHOOL', {
        id: paymentId,
        studentId: 'kok-1002',
        studentName: 'Chidera Ibrahim',
        amount: 1,
        method: 'Cash',
        reference: `VERIFY-${stamp}`,
        term: 'Third Term',
        date: new Date().toISOString().slice(0, 10),
      }, ['kok-1002']),
    );
    check('accountant can record a payment', !payError, payError?.message ?? 'inserted');
    if (!payError) created.push(['payments', paymentId]);

    const { error: bookError } = await accountant.from('documents').insert(
      row('resources', `verify-book-${stamp}`, 'ALL', { id: `verify-book-${stamp}`, title: 'Nope' }),
    );
    check('accountant cannot manage the library catalogue', Boolean(bookError), bookError?.message ?? 'no error');

    const librarian = await signIn('librarian@kingofkings.sch.ng');
    const bookId = `verify-book-${stamp}`;
    const { error: libError } = await librarian.from('documents').insert(
      row('resources', bookId, 'ALL', {
        id: bookId,
        title: 'Verification book',
        author: 'Test',
        type: 'Book',
        subject: 'General',
        division: 'NURSERY_PRIMARY',
        copies: 1,
        available: 1,
      }),
    );
    check('librarian can manage the library catalogue', !libError, libError?.message ?? 'inserted');
    if (!libError) created.push(['resources', bookId]);

    const { error: libPay } = await librarian.from('documents').insert(
      row('payments', `verify-lib-pay-${stamp}`, 'ALL', { id: `verify-lib-pay-${stamp}`, studentId: 'kok-1002', amount: 1 }),
    );
    check('librarian cannot record payments', Boolean(libPay), libPay?.message ?? 'no error');
  }

  /* --------------------- staff read separation (can_read) ------------------ */
  {
    const countDocs = async (supabase, collection) => {
      const { data, error } = await supabase.from('documents').select('record_id').eq('collection', collection);
      if (error) return -1;
      return (data ?? []).length;
    };

    const teacher = await signIn('teacher@kingofkings.sch.ng');
    check('teacher cannot read fee payments', (await countDocs(teacher, 'payments')) === 0);    check('teacher cannot read the fee schedule', (await countDocs(teacher, 'feeCategories')) === 0);
    const { error: usageLeak } = await teacher.from('tutor_usage').select('user_id').limit(1);
    check('signed-in users cannot read tutor usage', Boolean(usageLeak), usageLeak?.message ?? 'no error');
    check('teacher cannot read admission applications', (await countDocs(teacher, 'applications')) === 0);
    check('teacher can read class results', (await countDocs(teacher, 'results')) > 0);
    check('teacher can read attendance', (await countDocs(teacher, 'attendance')) > 0);

    const accountant = await signIn('accountant@kingofkings.sch.ng');
    check('accountant can read the fee schedule', (await countDocs(accountant, 'feeCategories')) > 0);
    check('accountant cannot read results', (await countDocs(accountant, 'results')) === 0);
    check('accountant cannot read attendance', (await countDocs(accountant, 'attendance')) === 0);

    const librarian = await signIn('librarian@kingofkings.sch.ng');
    check('librarian can read the catalogue', (await countDocs(librarian, 'resources')) > 0);
    check('librarian cannot read results', (await countDocs(librarian, 'results')) === 0);

    const registrar = await signIn('registrar@kingofkings.sch.ng');
    check('registrar cannot read fee payments', (await countDocs(registrar, 'payments')) === 0);
    check('registrar can read admission applications', (await countDocs(registrar, 'applications')) > 0);
    check('registrar can read the fee schedule', (await countDocs(registrar, 'feeCategories')) > 0);

    const student = await signIn('student@kingofkings.sch.ng');
    check('student cannot read fee payments', (await countDocs(student, 'payments')) === 0);
    check('student cannot read the fee schedule', (await countDocs(student, 'feeCategories')) === 0);

    const primaryAdmin = await signIn('primaryadmin@kingofkings.sch.ng');
    const { data: primaryStudents } = await primaryAdmin
      .from('documents')
      .select('division')
      .eq('collection', 'students');
    check(
      'primary admin only sees its own division',
      (primaryStudents ?? []).length > 0 &&
        primaryStudents.every((r) => r.division === 'NURSERY_PRIMARY' || r.division === 'ALL'),
      [...new Set((primaryStudents ?? []).map((r) => r.division))].join(', '),
    );

    const secondaryAdmin = await signIn('secondaryadmin@kingofkings.sch.ng');
    const { data: secondaryStudents } = await secondaryAdmin
      .from('documents')
      .select('division')
      .eq('collection', 'students');
    check(
      'secondary admin only sees its own division',
      (secondaryStudents ?? []).length > 0 &&
        secondaryStudents.every((r) => r.division === 'HIGH_SCHOOL' || r.division === 'ALL'),
      [...new Set((secondaryStudents ?? []).map((r) => r.division))].join(', '),
    );
  }
} catch (error) {
  check('verification suite completed', false, error instanceof Error ? error.message : String(error));
} finally {
  const admin = await signIn('admin@kingofkings.sch.ng');
  for (const [collection, recordId] of created) {
    await admin.from('documents').delete().eq('collection', collection).eq('record_id', recordId);
  }
  const leftover = await admin
    .from('documents')
    .select('record_id')
    .like('record_id', `verify-%${stamp}`);
  check('test rows cleaned up', (leftover.data ?? []).length === 0, `${leftover.data?.length ?? 0} leftover`);
}

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
