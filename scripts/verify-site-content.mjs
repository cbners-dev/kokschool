#!/usr/bin/env node
/** Verify the siteContent CMS policies: anon read, admin write, others denied. */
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
      const m = line.match(/^([A-Za-z_]+)=(.*?)\r?$/);
      if (m) env[m[1]] = m[2].trim();
    }
  } catch {}
}

const client = () =>
  createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

async function login(email) {
  const supabase = client();
  const { error } = await supabase.auth.signInWithPassword({ email, password: 'kok1234' });
  if (error) throw new Error(`${email}: ${error.message}`);
  return supabase;
}

const section = 'settings';
const probeId = `probe-${Date.now()}`;
let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const anon = client();
const initial = await anon.from('documents').select('record_id').eq('collection', 'siteContent');
check('anonymous can read siteContent', !initial.error, initial.error?.message ?? `${initial.data?.length ?? 0} rows`);

const accountant = await login('accountant@kingofkings.sch.ng');
const denied = await accountant.from('documents').insert({
  collection: 'siteContent',
  record_id: 'probe-section',
  division: null,
  owner_ids: [],
  data: { heroTitle: 'Nope' },
});
check('accountant cannot publish website content', Boolean(denied.error), denied.error?.message ?? 'no error');

const parent = await login('parent@kingofkings.sch.ng');
const parentDenied = await parent.from('documents').insert({
  collection: 'siteContent',
  record_id: 'probe-section',
  division: null,
  owner_ids: [],
  data: { heroTitle: 'Nope' },
});
check('parent cannot publish website content', Boolean(parentDenied.error), parentDenied.error?.message ?? 'no error');

const admin = await login('admin@kingofkings.sch.ng');
const { error: writeError } = await admin.from('documents').upsert(
  {
    collection: 'siteContent',
    record_id: probeId,
    division: null,
    owner_ids: [],
    data: { probe: true },
  },
  { onConflict: 'collection,record_id' },
);
check('admin can publish website content', !writeError, writeError?.message ?? 'upserted');

const publicRead = await anon.from('documents').select('record_id').eq('record_id', probeId);
check('published content is visible to visitors', (publicRead.data ?? []).length === 1, `${publicRead.data?.length ?? 0} rows`);

const { error: removeError } = await admin
  .from('documents')
  .delete()
  .eq('collection', 'siteContent')
  .eq('record_id', probeId);
check('admin can remove website content', !removeError, removeError?.message ?? 'deleted');

const leftover = await anon.from('documents').select('record_id').eq('record_id', probeId);
check('probe row cleaned up', (leftover.data ?? []).length === 0, `${leftover.data?.length ?? 0} leftover`);

console.log(`\n${pass}/${pass + fail} checks passed.`);
process.exit(fail ? 1 : 0);
