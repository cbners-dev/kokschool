#!/usr/bin/env node
/**
 * Apply supabase/schema.sql to a Supabase project via the Management API.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_ACCESS_TOKEN="sbp_..."; $env:SUPABASE_PROJECT_REF="xxxx"; node scripts/apply-schema.mjs
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Try to load from .env file if env vars not set
const envPath = join(dirname(fileURLToPath(import.meta.url)), '..', '.env');
try {
  const envContent = await readFile(envPath, 'utf8');
  const envLines = envContent.split('\n');
  for (const line of envLines) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) {
      process.env[match[1]] = match[2];
    }
  }
} catch {}

const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF;

if (!token || !ref) {
  console.error('Set SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF first.');
  process.exit(1);
}

 // Ensure avatar/signature columns exist on profiles (may be missing from older DBs)
for (const query of [
  "alter table public.profiles add column if not exists avatar_url text;",
  "alter table public.profiles add column if not exists signature_url text;",
]) {
  await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  });
}

const here = dirname(fileURLToPath(import.meta.url));
const sql = await readFile(join(here, '..', 'supabase', 'schema.sql'), 'utf8');

const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ query: sql }),
});

const text = await response.text();
if (!response.ok) {
  console.error(`Schema failed (${response.status}):`);
  console.error(text);
  process.exit(1);
}

console.log('Schema applied successfully.');
console.log(text.slice(0, 2000));
