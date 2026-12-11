#!/usr/bin/env node
/** Verify the feeCategories RLS path: seeded data, view-only registrar, accountant writes. */
import { createClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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

const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;
const client = () =>
  createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function login(email) {
  const supabase = client();
  const { error } = await supabase.auth.signInWithPassword({ email, password: 'kok1234' });
  if (error) throw new Error(`${email}: ${error.message}`);
  return supabase;
}

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const probeId = `verify-fee-${Date.now()}`;
const probe = {
  id: probeId,
  name: 'Verification category',
  type: 'other',
  amount: 1234,
  isActive: true,
};
const row = (data) => ({
  collection: 'feeCategories',
  record_id: probeId,
  division: null,
  owner_ids: [],
  data,
});

try {
  const anon = client();
  const anonRead = await anon.from('documents').select('record_id').eq('collection', 'feeCategories');
  check('anonymous cannot read the fee schedule', (anonRead.data ?? []).length === 0, `${anonRead.data?.length ?? 0} rows`);

  const parent = await login('parent@kingofkings.sch.ng');
  const parentWrite = await parent.from('documents').insert(row(probe));
  check('parent cannot write fee categories', Boolean(parentWrite.error), parentWrite.error?.message ?? 'no error');

  const registrar = await login('registrar@kingofkings.sch.ng');
  const registrarRead = await registrar
    .from('documents')
    .select('record_id')
    .eq('collection', 'feeCategories');
  check('registrar can view the fee schedule', (registrarRead.data ?? []).length >= 10, `${registrarRead.data?.length ?? 0} rows`);
  const registrarWrite = await registrar.from('documents').insert(row(probe));
  check('registrar is view-only', Boolean(registrarWrite.error), registrarWrite.error?.message ?? 'no error');

  const accountant = await login('accountant@kingofkings.sch.ng');
  const insert = await accountant.from('documents').insert(row(probe));
  check('accountant can add a category', !insert.error, insert.error?.message ?? 'inserted');

  const update = await accountant
    .from('documents')
    .update({ data: { ...probe, amount: 4321 } })
    .eq('collection', 'feeCategories')
    .eq('record_id', probeId);
  check('accountant can edit a category', !update.error, update.error?.message ?? 'updated');

  const readBack = await accountant
    .from('documents')
    .select('data')
    .eq('collection', 'feeCategories')
    .eq('record_id', probeId)
    .maybeSingle();
  const stored = readBack.data?.data;
  check(
    'edited amount is stored',
    Number(stored?.amount) === 4321,
    `amount ${String(stored?.amount)}`,
  );

  const remove = await accountant
    .from('documents')
    .delete()
    .eq('collection', 'feeCategories')
    .eq('record_id', probeId);
  check('accountant can delete a category', !remove.error, remove.error?.message ?? 'deleted');

  const leftover = await accountant
    .from('documents')
    .select('record_id')
    .eq('collection', 'feeCategories')
    .eq('record_id', probeId);
  check('probe row cleaned up', (leftover.data ?? []).length === 0, `${leftover.data?.length ?? 0} leftover`);

  const schedule = await accountant
    .from('documents')
    .select('record_id')
    .eq('collection', 'feeCategories');
  check('ten default categories are published', (schedule.data ?? []).length === 10, `${schedule.data?.length ?? 0} rows`);
} catch (error) {
  check('fee category verification completed', false, error instanceof Error ? error.message : String(error));
}

console.log(`\n${pass}/${pass + fail} checks passed.`);
process.exit(fail ? 1 : 0);
