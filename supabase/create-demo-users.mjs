#!/usr/bin/env node
/**
 * Create/repair every demo portal account in Supabase Auth.
 *
 * This list must stay in sync with `DEMO_ACCOUNTS` in
 * `src/store/useAuthStore.ts` — the login page renders that list, so every
 * email shown there has to exist in Supabase with the same password.
 *
 * Safe to re-run: existing users are updated in place.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://xxxx.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="eyJ..."
 *   node supabase/create-demo-users.mjs
 */
const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
  process.exit(1);
}

const password = 'kok1234';

const accounts = [
  {
    email: 'admin@kingofkings.sch.ng',
    legacy_id: 'usr-admin',
    name: 'Mrs. Adaeze Okafor',
    role: 'ADMIN',
    division: 'ALL',
    title: 'School Administrator',
    phone: '+234 803 000 0001',
    linked_student_ids: [],
  },
  {
    email: 'primaryadmin@kingofkings.sch.ng',
    legacy_id: 'usr-primary-admin',
    name: 'Mrs. Chinedu Okafor',
    role: 'ADMIN_PRIMARY',
    division: 'NURSERY_PRIMARY',
    title: 'Primary School Administrator',
    phone: '+234 803 000 0008',
    linked_student_ids: [],
  },
  {
    email: 'secondaryadmin@kingofkings.sch.ng',
    legacy_id: 'usr-secondary-admin',
    name: 'Mr. Adebola Adeyemi',
    role: 'ADMIN_SECONDARY',
    division: 'HIGH_SCHOOL',
    title: 'Secondary School Administrator',
    phone: '+234 803 000 0009',
    linked_student_ids: [],
  },
  {
    email: 'primaryteacher1@kingofkings.sch.ng',
    legacy_id: 'usr-primary-teacher1',
    name: 'Mrs. Funmi Adeyemi',
    role: 'TEACHER',
    division: 'NURSERY_PRIMARY',
    title: 'Class Teacher',
    phone: '+234 803 003 0011',
    linked_student_ids: [],
  },
  {
    email: 'primaryteacher2@kingofkings.sch.ng',
    legacy_id: 'usr-primary-teacher2',
    name: 'Mr. Segun Olamide',
    role: 'TEACHER',
    division: 'NURSERY_PRIMARY',
    title: 'Class Teacher',
    phone: '+234 803 003 0012',
    linked_student_ids: [],
  },
  {
    email: 'secondaryteacher1@kingofkings.sch.ng',
    legacy_id: 'usr-secondary-teacher1',
    name: 'Mrs. Chioma Nwosu',
    role: 'TEACHER',
    division: 'HIGH_SCHOOL',
    title: 'Head of Mathematics',
    phone: '+234 803 003 0013',
    linked_student_ids: [],
  },
  {
    email: 'secondaryteacher2@kingofkings.sch.ng',
    legacy_id: 'usr-secondary-teacher2',
    name: 'Mr. Emeka Okoro',
    role: 'TEACHER',
    division: 'HIGH_SCHOOL',
    title: 'Head of English',
    phone: '+234 803 003 0014',
    linked_student_ids: [],
  },
  {
    email: 'registrar@kingofkings.sch.ng',
    legacy_id: 'usr-registrar',
    name: 'Mr. Samuel Eze',
    role: 'REGISTRAR',
    division: 'ALL',
    title: 'Admissions Registrar',
    phone: '+234 803 000 0002',
    linked_student_ids: [],
  },
  {
    email: 'accountant@kingofkings.sch.ng',
    legacy_id: 'usr-accountant',
    name: 'Mrs. Blessing Adeyemi',
    role: 'ACCOUNTANT',
    division: 'ALL',
    title: 'Bursar',
    phone: '+234 803 000 0003',
    linked_student_ids: [],
  },
  {
    email: 'primaryaccountant@kingofkings.sch.ng',
    legacy_id: 'usr-primary-accountant',
    name: 'Mrs. Funmi Okafor',
    role: 'ACCOUNTANT',
    division: 'NURSERY_PRIMARY',
    title: 'Primary Bursar',
    phone: '+234 803 003 0015',
    linked_student_ids: [],
  },
  {
    email: 'secondaryaccountant@kingofkings.sch.ng',
    legacy_id: 'usr-secondary-accountant',
    name: 'Mr. Kunle Adeyemi',
    role: 'ACCOUNTANT',
    division: 'HIGH_SCHOOL',
    title: 'Secondary Bursar',
    phone: '+234 803 003 0016',
    linked_student_ids: [],
  },
  {
    email: 'teacher@kingofkings.sch.ng',
    legacy_id: 'usr-teacher',
    name: 'Mr. Daniel Mbah',
    role: 'TEACHER',
    division: 'HIGH_SCHOOL',
    title: 'Head of Science',
    phone: '+234 803 000 0004',
    linked_student_ids: [],
  },
  {
    email: 'librarian@kingofkings.sch.ng',
    legacy_id: 'usr-librarian',
    name: 'Miss Grace Nwosu',
    role: 'LIBRARIAN',
    division: 'ALL',
    title: 'School Librarian',
    phone: '+234 803 000 0005',
    linked_student_ids: [],
  },
  {
    email: 'parent@kingofkings.sch.ng',
    legacy_id: 'usr-parent',
    name: 'Mr. & Mrs. Ibrahim',
    role: 'PARENT',
    division: 'ALL',
    title: 'Parent',
    phone: '+234 803 000 0006',
    linked_student_ids: ['kok-1002', 'kok-1008'],
  },
  {
    email: 'student@kingofkings.sch.ng',
    legacy_id: 'usr-student',
    name: 'Chidera Ibrahim',
    role: 'STUDENT',
    division: 'HIGH_SCHOOL',
    title: 'SSS 2 Student',
    phone: '+234 803 000 0007',
    linked_student_ids: ['kok-1002'],
  },
  {
    email: 'primarystudent@kingofkings.sch.ng',
    legacy_id: 'usr-primary-student',
    name: 'Khalid Ibrahim',
    role: 'STUDENT',
    division: 'NURSERY_PRIMARY',
    title: 'Primary 4 Student',
    phone: '+234 803 000 0010',
    linked_student_ids: ['kok-1008'],
  },
  {
    email: 'secondarystudent@kingofkings.sch.ng',
    legacy_id: 'usr-secondary-student',
    name: 'Chidera Ibrahim',
    role: 'STUDENT',
    division: 'HIGH_SCHOOL',
    title: 'SSS 2 Student',
    phone: '+234 803 000 0011',
    linked_student_ids: ['kok-1002'],
  },
  {
    email: 'owner@kingofkings.software',
    legacy_id: 'usr-owner',
    name: 'Software Platform Owner',
    role: 'SOFTWARE_OWNER',
    division: 'ALL',
    title: 'Platform Owner',
    phone: '+234 803 000 0001',
    linked_student_ids: [],
  },
];

const adminHeaders = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json',
};

async function listUsers() {
  const users = [];
  for (let page = 1; page <= 20; page += 1) {
    const response = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, {
      headers: adminHeaders,
    });
    if (!response.ok) throw new Error(`list users failed (${response.status}): ${await response.text()}`);
    const body = await response.json();
    const batch = body.users ?? [];
    users.push(...batch);
    if (batch.length < 200) break;
  }
  return users;
}

async function createUser(account) {
  const response = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      email: account.email,
      password: account.password ?? password,
      email_confirm: true,
      user_metadata: account,
    }),
  });
  if (!response.ok) throw new Error(`create ${account.email} failed (${response.status}): ${await response.text()}`);
  return response.json();
}

async function updateUser(id, account) {
  const response = await fetch(`${url}/auth/v1/admin/users/${id}`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({
      password: account.password ?? password,
      email_confirm: true,
      user_metadata: account,
    }),
  });
  if (!response.ok) throw new Error(`update ${account.email} failed (${response.status}): ${await response.text()}`);
  return response.json();
}

async function upsertProfile(userId, account) {
  const response = await fetch(`${url}/rest/v1/profiles?on_conflict=id`, {
    method: 'POST',
    headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: userId,
      legacy_id: account.legacy_id,
      email: account.email,
      name: account.name,
      role: account.role,
      division: account.division,
      title: account.title,
      phone: account.phone,
      linked_student_ids: account.linked_student_ids,
    }),
  });
  if (!response.ok) throw new Error(`profile ${account.email} failed (${response.status}): ${await response.text()}`);
}

const existing = await listUsers();
const byEmail = new Map(existing.map((user) => [user.email?.toLowerCase(), user]));

let created = 0;
let updated = 0;

for (const account of accounts) {
  const found = byEmail.get(account.email.toLowerCase());
  const user = found ? await updateUser(found.id, account) : await createUser(account);
  await upsertProfile(user.id, account);
  if (found) updated += 1;
  else created += 1;
  console.log(`${found ? 'updated' : 'created'} ${account.email} -> ${account.role}`);
}

console.log(
  `\nDone. ${accounts.length} demo accounts ready (${created} created, ${updated} updated, default password: ${password}).`,
);
