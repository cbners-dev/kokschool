#!/usr/bin/env node
/**
 * Publish the default fee schedule into Supabase.
 *
 * Idempotent: uses the seed category ids as document record ids, so running it
 * again only refreshes the ten default rows. Requires a signed-in administrator
 * (feeCategories writes are admin/accountant only under RLS).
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
const anonKey = env.VITE_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or .env.local) first.');
  process.exit(1);
}

const categories = [
  { id: 'fc-1', name: 'Tuition Fee', type: 'tuition', division: 'NURSERY_PRIMARY', amount: 250000, isActive: true, description: 'Annual tuition fee for Nursery & Primary division' },
  { id: 'fc-2', name: 'Tuition Fee', type: 'tuition', division: 'HIGH_SCHOOL', amount: 450000, isActive: true, description: 'Annual tuition fee for High School division' },
  { id: 'fc-3', name: 'Exam Fee', type: 'exam', division: 'NURSERY_PRIMARY', amount: 15000, isActive: true, description: 'Termly examination administration fee' },
  { id: 'fc-4', name: 'Exam Fee', type: 'exam', division: 'HIGH_SCHOOL', amount: 25000, isActive: true, description: 'Termly examination administration fee' },
  { id: 'fc-5', name: 'Library Fee', type: 'library', division: 'NURSERY_PRIMARY', amount: 10000, isActive: true, description: 'Library usage and resource fee' },
  { id: 'fc-6', name: 'Library Fee', type: 'library', division: 'HIGH_SCHOOL', amount: 20000, isActive: true, description: 'Library usage and resource fee' },
  { id: 'fc-7', name: 'Activity Fee', type: 'activity', division: 'NURSERY_PRIMARY', amount: 5000, isActive: true, description: 'Co-curricular and activity fee' },
  { id: 'fc-8', name: 'Activity Fee', type: 'activity', division: 'HIGH_SCHOOL', amount: 10000, isActive: true, description: 'Co-curricular and activity fee' },
  { id: 'fc-9', name: 'Boarding Fee', type: 'boarding', division: 'HIGH_SCHOOL', amount: 300000, isActive: true, description: 'Optional boarding facility fee' },
  { id: 'fc-10', name: 'Development Levy', type: 'other', amount: 50000, isActive: true, description: 'Annual development and infrastructure levy' },
];

const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: auth, error: authError } = await supabase.auth.signInWithPassword({
  email: 'admin@kingofkings.sch.ng',
  password: 'kok1234',
});
if (authError) {
  console.error('Admin sign-in failed:', authError.message);
  process.exit(1);
}
console.log('Signed in as', auth.user.email);

const rows = categories.map((category) => ({
  collection: 'feeCategories',
  record_id: category.id,
  division: category.division ?? null,
  owner_ids: [],
  data: category,
}));

const { error } = await supabase.from('documents').upsert(rows, { onConflict: 'collection,record_id' });
if (error) {
  console.error('Seeding failed:', error.message);
  process.exit(1);
}

const { data: check, error: checkError } = await supabase
  .from('documents')
  .select('record_id')
  .eq('collection', 'feeCategories');
if (checkError) {
  console.error('Verification failed:', checkError.message);
  process.exit(1);
}
console.log(`Published ${check.length} fee categories.`);
