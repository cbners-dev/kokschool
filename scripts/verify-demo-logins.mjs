#!/usr/bin/env node
/**
 * Verify that every account advertised on the login page can sign in.
 *
 * The email list mirrors `DEMO_ACCOUNTS` in `src/store/useAuthStore.ts`.
 * Loads Supabase config from `.env.local` / `.env`, so `npm run db:verify:demo`
 * works without exporting anything.
 */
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
const anon = env.VITE_SUPABASE_ANON_KEY;

if (!url || !anon) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local first.');
  process.exit(1);
}

const emails = [
  'admin@kingofkings.sch.ng',
  'primaryadmin@kingofkings.sch.ng',
  'secondaryadmin@kingofkings.sch.ng',
  'primaryteacher1@kingofkings.sch.ng',
  'primaryteacher2@kingofkings.sch.ng',
  'secondaryteacher1@kingofkings.sch.ng',
  'secondaryteacher2@kingofkings.sch.ng',
  'registrar@kingofkings.sch.ng',
  'accountant@kingofkings.sch.ng',
  'primaryaccountant@kingofkings.sch.ng',
  'secondaryaccountant@kingofkings.sch.ng',
  'teacher@kingofkings.sch.ng',
  'librarian@kingofkings.sch.ng',
  'parent@kingofkings.sch.ng',
  'student@kingofkings.sch.ng',
  'primarystudent@kingofkings.sch.ng',
  'secondarystudent@kingofkings.sch.ng',
  'owner@kingofkings.software',
];

const client = () =>
  createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });

let failed = 0;
for (const email of emails) {
  const supabase = client();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: 'kok1234',
  });
  if (error || !data.session) {
    failed += 1;
    console.log(`FAIL ${email} -> ${error?.message ?? 'no session'}`);
    continue;
  }
  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('role, division')
    .eq('id', data.user.id)
    .maybeSingle();
  console.log(
    `PASS ${email} -> ${pErr ? 'profile not visible' : `${profile?.role}/${profile?.division}`}`,
  );
  await supabase.auth.signOut();
}

console.log(`\n${emails.length - failed}/${emails.length} demo accounts signed in.`);
process.exit(failed === 0 ? 0 : 1);
