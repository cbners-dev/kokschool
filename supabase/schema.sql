-- King of Kings International City Schools — Supabase schema
-- Run in the Supabase SQL editor or via the Management API.
--
-- Design notes
-- ------------
-- The portal is a document-oriented school platform: every collection (students,
-- fees, assignments, results, ...) is stored as one JSON document row in
-- `public.documents`.  This keeps the client simple and lets us enforce the same
-- access model for every collection with a single set of RLS policies.
-- `public.profiles` is the relational identity table that links Supabase Auth
-- users to portal roles, divisions and linked children.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  legacy_id text unique not null,
  email text not null,
  name text not null,
  role text not null check (
    role in (
      'SOFTWARE_OWNER',
      'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'REGISTRAR',
      'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'APPLICANT'
    )
  ),
  division text not null default 'ALL' check (division in ('NURSERY_PRIMARY', 'HIGH_SCHOOL', 'ALL')),
  title text,
  salutation text,
  phone text,
  avatar_url text,
  signature_url text,
  linked_student_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep older databases in sync: the division-admin roles were added after the
-- first release, so re-assert the constraint for existing installs.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (
  role in (
    'SOFTWARE_OWNER',
    'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'REGISTRAR',
    'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'APPLICANT'
  )
);

alter table public.profiles add column if not exists signature_url text;
alter table public.profiles add column if not exists salutation text;
alter table public.profiles enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Documents (one row per record in every portal collection)
-- ---------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  collection text not null,
  record_id text not null,
  division text,
  owner_ids text[] not null default '{}',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (collection, record_id)
);

create index if not exists documents_collection_idx on public.documents (collection);
create index if not exists documents_division_idx on public.documents (division);
create index if not exists documents_owner_ids_idx on public.documents using gin (owner_ids);

alter table public.documents enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Helper functions used by RLS
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists documents_set_updated_at on public.documents;
create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_division()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select division from public.profiles where id = auth.uid();
$$;

create or replace function public.current_linked_ids()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(linked_student_ids, '{}') from public.profiles where id = auth.uid();
$$;

-- Divisions of the children linked to the signed-in parent/student.
create or replace function public.my_divisions()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct division), '{}')
  from public.documents
  where collection = 'students'
    and record_id = any (public.current_linked_ids())
    and division is not null;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_role() in ('SUPER_ADMIN', 'ADMIN'), false);
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.current_role() in (
      'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY',
      'REGISTRAR', 'ACCOUNTANT', 'LIBRARIAN', 'TEACHER'
    ),
    false
  );
$$;

create or replace function public.is_family()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_role() in ('PARENT', 'STUDENT'), false);
$$;

-- Division visibility for staff. Admin (division ALL) sees everything.
create or replace function public.division_visible(target text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.current_division() = 'ALL' then true
    when target is null or target = 'ALL' then true
    else target = public.current_division()
  end;
$$;

-- Division visibility for parents/students, based on their linked children.
create or replace function public.family_division_visible(target text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target is null or target = 'ALL' then true
    when cardinality(public.my_divisions()) = 0 then true
    else target = any (public.my_divisions())
  end;
$$;

create or replace function public.content_collections()
returns text[]
language sql
immutable
as $$
  select array[
    'announcements', 'resources', 'materials', 'timetable', 'assignments',
    'quizzes', 'cbtTests', 'readingResources', 'badges', 'rewards', 'competitions',
    'competitionScores', 'devotionals', 'characterChallenges', 'settings'
  ]::text[];
$$;

create or replace function public.family_write_collections()
returns text[]
language sql
immutable
as $$
  select array[
    'submissions', 'quizAttempts', 'cbtAttempts', 'readingSubmissions', 'characterEntries',
    'redemptions', 'pointEntries', 'paymentApprovals'
  ]::text[];
$$;

-- Parent portal monitoring collections: notices, timetable, fee structure and
-- shared settings. Learning collections stay with student accounts.
create or replace function public.parent_content_collections()
returns text[]
language sql
immutable
as $$
  select array['announcements', 'timetable', 'feeCategories', 'settings']::text[];
$$;

-- Child-scoped records a parent may read for monitoring.
create or replace function public.parent_record_collections()
returns text[]
language sql
immutable
as $$
  select array['students', 'payments', 'paymentApprovals', 'results', 'attendance']::text[];
$$;

-- The only family write left to parents: submitting a fee payment for approval.
create or replace function public.parent_write_collections()
returns text[]
language sql
immutable
as $$
  select array['paymentApprovals']::text[];
$$;

-- Which collections a staff member may manage (insert/update/delete).
-- Teachers can read settings (points, engagement schedules, teacher class
-- assignments) but must never write them: `settings:teacherAssignments`
-- decides which classes a teacher may announce to, so write access there
-- would let a teacher assign themselves any class. Settings stay admin-only.
create or replace function public.can_manage(coll text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case public.current_role()
    when 'SUPER_ADMIN' then true
    when 'ADMIN' then true
    when 'ADMIN_PRIMARY' then true
    when 'ADMIN_SECONDARY' then true
    when 'REGISTRAR' then coll in ('applications', 'students', 'enquiries', 'announcements', 'paymentApprovals')
    when 'ACCOUNTANT' then coll in ('students', 'payments', 'paymentApprovals', 'announcements')
    when 'LIBRARIAN' then coll in ('resources', 'announcements')
    when 'TEACHER' then coll in (
      'announcements', 'materials', 'timetable', 'assignments', 'quizzes',
      'cbtTests', 'readingResources', 'results', 'attendance', 'competitions',
      'competitionScores', 'devotionals', 'characterChallenges',
      'characterNominations', 'pointEntries', 'studentBadges', 'submissions',
      'redemptions'
    )
    else false
  end
  and coll <> 'paymentSecrets';
$$;

-- Which collections a staff member may read. Kept separate from `can_manage`
-- so, for example, a teacher can read the class timetable and results but never
-- payments, the fee schedule, admissions enquiries or website settings.
create or replace function public.can_read(coll text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    -- Payment gateway secrets are server-only (Edge Functions use service role).
    when coll = 'paymentSecrets' then false
    else case public.current_role()
      when 'SUPER_ADMIN' then true
      when 'ADMIN' then true
      when 'ADMIN_PRIMARY' then true
      when 'ADMIN_SECONDARY' then true
      -- Registrars handle admissions and records, never money.
      when 'REGISTRAR' then coll <> 'payments'
      -- Finance sees students and fees only.
      when 'ACCOUNTANT' then coll in (
        'students', 'payments', 'paymentApprovals', 'feeCategories', 'announcements', 'settings'
      )
      when 'LIBRARIAN' then coll in (
        'students', 'resources', 'readingResources', 'readingSubmissions',
        'announcements', 'badges', 'studentBadges', 'rewards', 'redemptions',
        'pointEntries', 'settings'
      )
      -- Teachers see teaching data, never fees, admissions or the website CMS.
      when 'TEACHER' then coll in (
        'students', 'announcements', 'resources', 'materials', 'timetable',
        'assignments', 'submissions', 'quizzes', 'quizAttempts',
        'cbtTests', 'cbtAttempts',
        'readingResources', 'readingSubmissions', 'results', 'attendance',
        'competitions', 'competitionScores', 'devotionals',
        'characterChallenges', 'characterEntries', 'characterNominations',
        'pointEntries', 'badges', 'studentBadges', 'rewards', 'redemptions',
        'settings'
      )
      else false
    end
  end;
$$;

-- ---------------------------------------------------------------------------
-- 4. RLS policies for profiles
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_staff());

-- Profiles are created by the `handle_new_user` trigger (security definer) and
-- managed by the service role. Portal users must never be able to insert a
-- profile, otherwise they could choose their own role.
drop policy if exists profiles_insert on public.profiles;

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Users may only change their own display fields. Role, division and linked
-- children remain under administrator control (via service role / SQL).
revoke update on public.profiles from authenticated;
grant update (name, title, salutation, phone, avatar_url, signature_url) on public.profiles to authenticated;

-- Administrators manage how parents and staff are addressed from the Team
-- page. The RLS update policy above only lets users edit their own profile, so
-- this narrowly scoped security-definer function updates just the salutation
-- for the matching account email.
create or replace function public.admin_set_profile_salutation(p_email text, p_salutation text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if coalesce(public.current_role(), '') not in (
    'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY'
  ) then
    raise exception 'not allowed to update profile titles' using errcode = '42501';
  end if;

  update public.profiles
     set salutation = nullif(btrim(coalesce(p_salutation, '')), '')
   where lower(email) = lower(btrim(coalesce(p_email, '')))
     and coalesce(btrim(p_email), '') <> '';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.admin_set_profile_salutation(text, text) from public;
grant execute on function public.admin_set_profile_salutation(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. RLS policies for documents
-- ---------------------------------------------------------------------------
drop policy if exists documents_select on public.documents;
create policy documents_select on public.documents
  for select to authenticated
  using (
    (
      public.is_staff()
      and public.can_read(collection)
      and public.division_visible(division)
    )
    or (
      public.current_role() = 'PARENT'
      and (
        (
          collection = any (public.parent_record_collections())
          and owner_ids && public.current_linked_ids()
        )
        or (
          collection = any (public.parent_content_collections())
          and public.family_division_visible(division)
        )
      )
    )
    or (
      public.current_role() = 'STUDENT'
      and (
        (
          owner_ids && public.current_linked_ids()
          -- Students may read their own payment records/receipts; they still
          -- cannot write or modify them (see insert/update policies below).
        )
        or (
          collection = any (public.content_collections())
          and public.family_division_visible(division)
        )
      )
    )
  );

-- Public website content (news, events, gallery, testimonials, leadership and
-- site settings) is readable by everyone, including signed-out visitors. All
-- other collections stay private because this policy is the only one that
-- includes the `anon` role.
drop policy if exists documents_public_select on public.documents;
create policy documents_public_select on public.documents
  for select to anon, authenticated
  using (collection = 'siteContent');

drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents
  for insert to anon, authenticated
  with check (
    -- Public admissions and contact forms (anonymous or signed-in visitors).
    (collection in ('applications', 'enquiries'))
    or (public.is_admin() and collection <> 'paymentSecrets')
    or (
      public.is_staff()
      and public.can_manage(collection)
      and public.division_visible(division)
    )
    or (
      public.current_role() = 'PARENT'
      and collection = any (public.parent_write_collections())
      and owner_ids && public.current_linked_ids()
    )
    or (
      public.current_role() = 'STUDENT'
      and collection = any (public.family_write_collections())
      and owner_ids && public.current_linked_ids()
    )
  );

drop policy if exists documents_update on public.documents;
create policy documents_update on public.documents
  for update to authenticated
  using (
    (public.is_admin() and collection <> 'paymentSecrets')
    or (public.is_staff() and public.can_manage(collection) and public.division_visible(division))
    or (public.current_role() = 'STUDENT' and collection in ('resources', 'rewards'))
  )
  with check (
    (public.is_admin() and collection <> 'paymentSecrets')
    or (public.is_staff() and public.can_manage(collection) and public.division_visible(division))
    or (public.current_role() = 'STUDENT' and collection in ('resources', 'rewards'))
  );

drop policy if exists documents_delete on public.documents;
create policy documents_delete on public.documents
  for delete to authenticated
  using (
    (public.is_admin() and collection <> 'paymentSecrets')
    or (public.is_staff() and public.can_manage(collection) and public.division_visible(division))
  );

-- Parents/students may only change stock/availability on catalogue rows; never
-- prices, titles or ownership metadata.
create or replace function public.guard_document_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Trusted server-side jobs (Edge Functions using the service role key)
  -- must be able to record verified payments and update fee balances.
  if coalesce(auth.role(), '') = 'service_role'
     or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then
    return new;
  end if;

  if not public.is_staff() then
    if new.collection <> old.collection
       or new.record_id <> old.record_id
       or new.owner_ids <> old.owner_ids
       or new.division is distinct from old.division then
      raise exception 'not allowed';
    end if;

    if new.collection = 'resources' then
      if (old.data - 'available') <> (new.data - 'available') then
        raise exception 'only availability may change';
      end if;
    elsif new.collection = 'rewards' then
      if (old.data - 'stock') <> (new.data - 'stock') then
        raise exception 'only stock may change';
      end if;
    else
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists documents_guard_update on public.documents;
create trigger documents_guard_update
  before update on public.documents
  for each row execute function public.guard_document_update();

-- Reject rows whose owner list does not match the student named in the payload,
-- and rows whose record id does not match their own `id` field. This stops a
-- parent writing a linked-owner row that actually targets another child.
create or replace function public.guard_document_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  payload jsonb := coalesce(new.data, '{}'::jsonb);
  named_student text := nullif(payload ->> 'studentId', '');
  payload_id text := nullif(payload ->> 'id', '');
begin
  if payload_id is not null and payload_id <> new.record_id then
    raise exception 'record id does not match payload id';
  end if;

  if named_student is not null and not (new.owner_ids @> array[named_student]) then
    raise exception 'owner list does not include the named student';
  end if;

  -- A Paystack payment only exists after the server has verified it with
  -- Paystack. Staff-recorded (offline) rows carry recordedAt; never let one
  -- claim to be a card payment without the gateway confirmation written by
  -- verify-payment (which runs with the service role).
  if new.collection = 'payments'
     and coalesce(payload ->> 'method', '') = 'Paystack'
     and coalesce(payload ->> 'gateway', '') <> 'paystack'
     and coalesce(payload ->> 'recordedAt', '') <> '' then
    raise exception 'paystack payments must be verified before they are recorded';
  end if;

  return new;
end;
$$;

drop trigger if exists documents_guard_insert on public.documents;
create trigger documents_guard_insert
  before insert on public.documents
  for each row execute function public.guard_document_insert();

-- School announcements: general notices are managed by administrators (and
-- the registrar, who already holds announcement management access). Teachers
-- may only publish to classes assigned to them via the `teacherAssignments`
-- settings document, and may only manage/remove their own class notices.
create or replace function public.can_manage_general_announcements()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.current_role() in (
      'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'REGISTRAR'
    ),
    false
  );
$$;

-- Classes currently assigned to the signed-in teacher. Assignments are stored
-- in the portal settings document and keyed by the teacher's legacy portal id
-- (with the auth/profile UUID accepted as well).
create or replace function public.my_teacher_classes()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select legacy_id, id::text as auth_id
    from public.profiles
    where id = auth.uid()
  ),
  assignment as (
    select entry.value as entry
    from public.documents d
    join me on true
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(d.data) = 'array' then d.data else '[]'::jsonb end
    ) as entry(value)
    where d.collection = 'settings'
      and d.record_id = 'teacherAssignments'
      and (entry.value ->> 'userId' = me.legacy_id or entry.value ->> 'userId' = me.auth_id)
  )
  select coalesce(array_agg(distinct cls order by cls), '{}'::text[])
  from assignment a
  cross join lateral (
    select nullif(btrim(a.entry ->> 'className'), '') as cls
    union all
    select nullif(btrim(x.value), '')
    from jsonb_array_elements_text(
      case
        when jsonb_typeof(a.entry -> 'classNames') = 'array' then a.entry -> 'classNames'
        else '[]'::jsonb
      end
    ) as x(value)
  ) names
  where cls is not null;
$$;

create or replace function public.guard_announcement_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.current_role();
  v_classes text[];
  v_class text;
  v_author text;
  v_jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
begin
  -- Trusted server-side jobs and direct maintenance queries bypass the checks.
  if coalesce(auth.role(), '') = 'service_role'
     or v_jwt_role = 'service_role'
     or (auth.uid() is null and v_jwt_role = '') then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if public.can_manage_general_announcements() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if v_role = 'TEACHER' then
    v_classes := public.my_teacher_classes();
    select p.name into v_author from public.profiles p where p.id = auth.uid();

    if tg_op = 'DELETE' then
      if old.collection <> 'announcements' then
        return old;
      end if;
      v_class := nullif(btrim(coalesce(old.data ->> 'className', '')), '');
      if v_class is null or not (v_class = any(v_classes)) then
        raise exception 'teachers may only manage announcements for their assigned classes'
          using errcode = '42501';
      end if;
      if (public.current_division() <> 'ALL' and old.division is distinct from public.current_division())
         or coalesce(old.data ->> 'author', '') is distinct from coalesce(v_author, '') then
        raise exception 'teachers may only remove their own class announcements'
          using errcode = '42501';
      end if;
      return old;
    end if;

    if tg_op = 'INSERT' then
      if new.collection <> 'announcements' then
        return new;
      end if;
      v_class := nullif(btrim(coalesce(new.data ->> 'className', '')), '');
      if v_class is null or not (v_class = any(v_classes)) then
        raise exception 'teachers may only publish announcements to their assigned classes'
          using errcode = '42501';
      end if;
      if public.current_division() <> 'ALL'
         and new.division is distinct from public.current_division() then
        raise exception 'teachers may only publish announcements within their division'
          using errcode = '42501';
      end if;
      if coalesce(new.data ->> 'audience', '') not in ('Everyone', 'Parents', 'Students') then
        raise exception 'teachers may only send class announcements to parents or students'
          using errcode = '42501';
      end if;
      return new;
    end if;

    -- UPDATE: the existing row and the replacement row must both be class
    -- announcements owned by this teacher within their assigned classes.
    if old.collection = 'announcements' then
      v_class := nullif(btrim(coalesce(old.data ->> 'className', '')), '');
      if v_class is null or not (v_class = any(v_classes)) then
        raise exception 'teachers may only manage announcements for their assigned classes'
          using errcode = '42501';
      end if;
      if (public.current_division() <> 'ALL'
          and old.division is distinct from public.current_division())
         or coalesce(old.data ->> 'author', '') is distinct from coalesce(v_author, '') then
        raise exception 'teachers may only manage their own class announcements'
          using errcode = '42501';
      end if;
    end if;
    if new.collection = 'announcements' then
      v_class := nullif(btrim(coalesce(new.data ->> 'className', '')), '');
      if v_class is null or not (v_class = any(v_classes)) then
        raise exception 'teachers may only publish announcements to their assigned classes'
          using errcode = '42501';
      end if;
      if public.current_division() <> 'ALL'
         and new.division is distinct from public.current_division() then
        raise exception 'teachers may only publish announcements within their division'
          using errcode = '42501';
      end if;
      if coalesce(new.data ->> 'audience', '') not in ('Everyone', 'Parents', 'Students') then
        raise exception 'teachers may only send class announcements to parents or students'
          using errcode = '42501';
      end if;
      if old.collection = 'announcements'
         and coalesce(new.data ->> 'author', '') is distinct from coalesce(old.data ->> 'author', '') then
        raise exception 'teachers cannot change announcement authorship'
          using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  -- Any other role (finance, librarian, families, applicants) cannot manage
  -- announcements; general notices stay with administrators.
  if tg_op = 'DELETE' then
    if old.collection = 'announcements' then
      raise exception 'not allowed to manage announcements' using errcode = '42501';
    end if;
    return old;
  elsif tg_op = 'INSERT' then
    if new.collection = 'announcements' then
      raise exception 'not allowed to manage announcements' using errcode = '42501';
    end if;
    return new;
  else
    if old.collection = 'announcements' or new.collection = 'announcements' then
      raise exception 'not allowed to manage announcements' using errcode = '42501';
    end if;
    return new;
  end if;
end;
$$;

drop trigger if exists documents_guard_announcement_insert on public.documents;
create trigger documents_guard_announcement_insert
  before insert on public.documents
  for each row execute function public.guard_announcement_write();

drop trigger if exists documents_guard_announcement_update on public.documents;
create trigger documents_guard_announcement_update
  before update on public.documents
  for each row execute function public.guard_announcement_write();

drop trigger if exists documents_guard_announcement_delete on public.documents;
create trigger documents_guard_announcement_delete
  before delete on public.documents
  for each row execute function public.guard_announcement_write();

-- Manual payment requests (cash / bank transfer submitted by families) must
-- stay immutable and start pending. Any one authorised staff account
-- (accountant/bursar, school administrator or registrar) can approve
-- or reject a pending request. The first approval is final for everyone; the
-- approving account is recorded server-side from the signed-in profile.
create or replace function public.guard_payment_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  payload jsonb := coalesce(new.data, '{}'::jsonb);
  old_data jsonb := case when tg_op = 'UPDATE' then coalesce(old.data, '{}'::jsonb) else '{}'::jsonb end;
  approver_roles text[] := array['SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'REGISTRAR', 'ACCOUNTANT'];
  student_id text := nullif(payload ->> 'studentId', '');
  student_division text;
  amount_value numeric;
  actor_name text;
  actor_email text;
  actor_role text;
  actor_division text;
  now_iso text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if coalesce(auth.role(), '') = 'service_role'
     or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.collection <> 'paymentApprovals' then
      return new;
    end if;
    -- Supabase writes updates as INSERT ... ON CONFLICT DO UPDATE. PostgreSQL
    -- fires the BEFORE INSERT trigger for the proposed row before detecting the
    -- conflict, so when the row already exists let the BEFORE UPDATE branch
    -- validate the approval / rejection instead of requiring a pristine pending
    -- insert here.
    if exists (
      select 1 from public.documents
      where collection = 'paymentApprovals' and record_id = new.record_id
    ) then
      return new;
    end if;
    if student_id is null then
      raise exception 'payment request must name a student';
    end if;
    select division into student_division
      from public.documents
      where collection = 'students' and record_id = student_id
      limit 1;
    if student_division is null or new.division is distinct from student_division then
      raise exception 'payment request division must match the student record';
    end if;
    if not (new.owner_ids @> array[student_id]) then
      raise exception 'payment request must belong to the named student';
    end if;
    if coalesce(payload ->> 'status', '') <> 'Pending'
       or coalesce(payload ->> 'paymentId', '') <> ''
       or coalesce(payload ->> 'paymentReference', '') <> ''
       or coalesce(payload ->> 'approvedAt', '') <> ''
       or coalesce(payload ->> 'approvedBy', '') <> ''
       or coalesce(payload ->> 'approvedByEmail', '') <> ''
       or coalesce(payload ->> 'approvedByRole', '') <> ''
       or coalesce(payload ->> 'accountantApprovedAt', '') <> ''
       or coalesce(payload ->> 'staffApprovedAt', '') <> ''
       or coalesce(payload ->> 'rejectedAt', '') <> ''
       or coalesce(payload ->> 'rejectedBy', '') <> '' then
      raise exception 'manual payment requests must start pending without approvals';
    end if;
    if coalesce(payload ->> 'reference', '') = ''
       or coalesce(payload ->> 'evidencePath', '') = ''
       or coalesce(payload ->> 'term', '') = '' then
      raise exception 'payment request is missing its reference, term or evidence';
    end if;
    if coalesce(payload ->> 'method', '') not in ('Bank Transfer', 'Cash') then
      raise exception 'manual payment requests must be a bank transfer or cash';
    end if;
    amount_value := nullif(payload ->> 'amount', '')::numeric;
    if amount_value is null or amount_value <= 0 then
      raise exception 'payment request amount must be greater than zero';
    end if;
    if left(payload ->> 'evidencePath', length(student_id) + 1) <> student_id || '/' then
      raise exception 'payment evidence path must belong to the student';
    end if;
    return new;
  end if;

  -- UPDATE
  if old.collection <> 'paymentApprovals' and new.collection <> 'paymentApprovals' then
    return new;
  end if;
  if old.collection <> 'paymentApprovals' or new.collection <> 'paymentApprovals' then
    raise exception 'payment approval collection cannot change';
  end if;
  if new.record_id <> old.record_id
     or new.owner_ids <> old.owner_ids
     or new.division is distinct from old.division then
    raise exception 'payment approval identity cannot change';
  end if;
  if coalesce(old_data ->> 'status', '') in ('Approved', 'Rejected') then
    if payload is distinct from old_data then
      raise exception 'a reviewed payment request cannot be changed';
    end if;
    return new;
  end if;
  if coalesce(old_data ->> 'status', '') <> 'Pending' then
    raise exception 'payment request has an invalid status';
  end if;
  if (payload ->> 'studentId') is distinct from (old_data ->> 'studentId')
     or (payload ->> 'amount') is distinct from (old_data ->> 'amount')
     or (payload ->> 'method') is distinct from (old_data ->> 'method')
     or (payload ->> 'term') is distinct from (old_data ->> 'term')
     or (payload ->> 'reference') is distinct from (old_data ->> 'reference')
     or (payload ->> 'evidencePath') is distinct from (old_data ->> 'evidencePath') then
    raise exception 'payment request details cannot change after submission';
  end if;

  -- The approver identity always comes from the signed-in staff profile, never
  -- from browser-supplied fields.
  select name, email, role, division
    into actor_name, actor_email, actor_role, actor_division
    from public.profiles
    where id = auth.uid();
  if actor_role is null or not (actor_role = any (approver_roles)) then
    raise exception 'only authorised staff can approve or reject payment requests';
  end if;
  if actor_division is distinct from 'ALL' and actor_division is distinct from new.division then
    raise exception 'this payment request belongs to another division';
  end if;

  -- Older cached clients record only one legacy sign-off slot and leave the
  -- status pending; under the single-approval policy that is already final.
  if coalesce(payload ->> 'status', '') = 'Pending'
     and (
       (coalesce(payload ->> 'accountantApprovedAt', '') is distinct from coalesce(old_data ->> 'accountantApprovedAt', '')
        and coalesce(payload ->> 'accountantApprovedAt', '') <> '')
       or
       (coalesce(payload ->> 'staffApprovedAt', '') is distinct from coalesce(old_data ->> 'staffApprovedAt', '')
        and coalesce(payload ->> 'staffApprovedAt', '') <> '')
     ) then
    payload := jsonb_set(payload, '{status}', to_jsonb('Approved'::text), true);
  end if;

  if coalesce(payload ->> 'status', '') = 'Approved' then
    payload := payload || jsonb_build_object(
      'status', 'Approved',
      'approvedAt', now_iso,
      'approvedBy', actor_name,
      'approvedByEmail', actor_email,
      'approvedByRole', actor_role,
      'reviewedAt', now_iso,
      'reviewedBy', actor_name
    );
    if actor_role = 'ACCOUNTANT' then
      payload := payload || jsonb_build_object(
        'accountantApprovedAt', now_iso,
        'accountantApprovedBy', actor_name,
        'accountantApprovedEmail', actor_email
      );
    else
      payload := payload || jsonb_build_object(
        'staffApprovedAt', now_iso,
        'staffApprovedBy', actor_name,
        'staffApprovedRole', actor_role,
        'staffApprovedEmail', actor_email
      );
    end if;
    new.data := payload;
    return new;
  end if;

  if coalesce(payload ->> 'status', '') = 'Rejected' then
    payload := payload || jsonb_build_object(
      'status', 'Rejected',
      'rejectedAt', now_iso,
      'rejectedBy', actor_name,
      'rejectedByEmail', actor_email,
      'rejectedByRole', actor_role,
      'reviewedAt', now_iso,
      'reviewedBy', actor_name
    );
    if coalesce(payload ->> 'approvedAt', '') <> ''
       or coalesce(payload ->> 'approvedBy', '') <> '' then
      raise exception 'a rejected payment request cannot record approval';
    end if;
    new.data := payload;
    return new;
  end if;

  if coalesce(payload ->> 'status', '') <> 'Pending' then
    raise exception 'invalid payment request status';
  end if;
  if payload is distinct from old_data then
    raise exception 'only approval or rejection can change a pending payment request';
  end if;
  return new;
end;
$$;

drop trigger if exists documents_guard_payment_approval on public.documents;
create trigger documents_guard_payment_approval
  before insert or update on public.documents
  for each row execute function public.guard_payment_approval();

-- Once a payment request is Approved (one approval from any authorised staff
-- account is final) create the ledger payment and raise the pupil's feesPaid in
-- the same transaction. The approving account recorded on the request is
-- carried into the ledger's recordedBy field so all staff and daily collection
-- records show who approved it. The trigger is idempotent: a retried sync never
-- creates a second payment for the same request reference.
create or replace function public.finalize_payment_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  payload jsonb := coalesce(new.data, '{}'::jsonb);
  old_payload jsonb := case when tg_op = 'UPDATE' then coalesce(old.data, '{}'::jsonb) else '{}'::jsonb end;
  v_student_id text;
  v_reference text;
  v_amount numeric;
  v_student_payload jsonb;
  v_student_division text;
  v_payment_id text;
  v_existing_payment_id text;
  v_ledger_before numeric := 0;
  v_previous_paid numeric := 0;
  v_next_paid numeric := 0;
  v_category_id text;
  v_category_name text;
  v_recorded_by text;
  v_now timestamptz := now();
begin
  if tg_op <> 'UPDATE' or new.collection <> 'paymentApprovals' then
    return new;
  end if;
  if coalesce(old_payload ->> 'status', '') = 'Approved'
     or coalesce(payload ->> 'status', '') <> 'Approved' then
    return new;
  end if;
  if coalesce(payload ->> 'approvedAt', '') = ''
     or coalesce(payload ->> 'approvedBy', '') = '' then
    return new;
  end if;

  v_student_id := nullif(payload ->> 'studentId', '');
  v_reference := nullif(payload ->> 'reference', '');
  if v_student_id is null or v_reference is null then
    return new;
  end if;
  v_amount := greatest(0, coalesce(nullif(payload ->> 'amount', '')::numeric, 0));
  if v_amount <= 0 then
    return new;
  end if;

  select data into v_student_payload
    from public.documents
    where collection = 'students' and record_id = v_student_id
    for update;
  if v_student_payload is null then
    raise exception 'the student for this payment request no longer exists';
  end if;
  v_student_division := coalesce(v_student_payload ->> 'division', new.division);

  select record_id into v_existing_payment_id
    from public.documents
    where collection = 'payments'
      and data ->> 'reference' = v_reference
    limit 1;

  if v_existing_payment_id is null then
    select coalesce(sum(greatest(0, coalesce(nullif(d.data ->> 'amount', '')::numeric, 0))), 0)
      into v_ledger_before
      from public.documents d
      where d.collection = 'payments'
        and d.data ->> 'studentId' = v_student_id;
    select coalesce(nullif(data ->> 'feesPaid', '')::numeric, 0)
      into v_previous_paid
      from public.documents
      where collection = 'students' and record_id = v_student_id;
    v_next_paid := greatest(v_previous_paid, v_ledger_before) + v_amount;

    select record_id, data ->> 'name'
      into v_category_id, v_category_name
      from public.documents
      where collection = 'feeCategories'
        and division = v_student_division
        and coalesce((data ->> 'isActive')::boolean, false)
      order by case when data ->> 'type' = 'tuition' then 0 else 1 end, record_id
      limit 1;

    v_payment_id := 'pay-' || replace(gen_random_uuid()::text, '-', '');
    v_recorded_by := concat_ws(
      ' | ',
      nullif(payload ->> 'approvedBy', ''),
      case payload ->> 'approvedByRole'
        when 'SUPER_ADMIN' then 'School Owner'
        when 'ADMIN' then 'School Administrator'
        when 'ADMIN_PRIMARY' then 'Primary School Admin'
        when 'ADMIN_SECONDARY' then 'Secondary School Admin'
        when 'REGISTRAR' then 'Registrar'
        when 'ACCOUNTANT' then 'Accountant / Bursar'
        when 'TEACHER' then 'Teacher'
        else nullif(payload ->> 'approvedByRole', '')
      end,
      nullif(payload ->> 'approvedByEmail', '')
    );

    insert into public.documents (collection, record_id, division, owner_ids, data)
    values (
      'payments',
      v_payment_id,
      v_student_division,
      array[v_student_id],
      jsonb_strip_nulls(
        jsonb_build_object(
          'id', v_payment_id,
          'studentId', v_student_id,
          'studentName', coalesce(
            nullif(payload ->> 'studentName', ''),
            nullif(concat_ws(' ', v_student_payload ->> 'firstName', v_student_payload ->> 'surname'), '')
          ),
          'amount', v_amount,
          'method', payload ->> 'method',
          'reference', v_reference,
          'term', payload ->> 'term',
          'date', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD'),
          'categoryId', v_category_id,
          'categoryName', v_category_name,
          'evidenceName', payload ->> 'evidenceName',
          'evidencePath', payload ->> 'evidencePath',
          'evidenceMime', payload ->> 'evidenceMime',
          'evidenceSize', case when payload ? 'evidenceSize' and coalesce(payload ->> 'evidenceSize', '') <> ''
                               then (payload ->> 'evidenceSize')::numeric else null end,
          'recordedAt', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'recordedBy', nullif(v_recorded_by, '')
        )
      )
    );

    update public.documents
      set data = jsonb_set(data, '{feesPaid}', to_jsonb(v_next_paid), true)
      where collection = 'students' and record_id = v_student_id;
  else
    v_payment_id := v_existing_payment_id;
  end if;

  new.data := payload
    || jsonb_build_object('paymentId', v_payment_id, 'paymentReference', v_reference)
    || case
         when coalesce(payload ->> 'reviewedAt', '') = '' then
           jsonb_build_object(
             'reviewedAt', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
           )
         else '{}'::jsonb
       end;
  return new;
end;
$$;

drop trigger if exists zz_finalize_payment_approval on public.documents;
create trigger zz_finalize_payment_approval
  before update on public.documents
  for each row execute function public.finalize_payment_approval();

-- ---------------------------------------------------------------------------
-- 6. Table privileges
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.profiles to authenticated;

grant insert on public.documents to anon;
grant select on public.documents to anon;
grant select, insert, update, delete on public.documents to authenticated;

-- Server-side tooling (service role) manages accounts and profiles.
grant all on public.profiles to service_role;
grant all on public.documents to service_role;

-- ---------------------------------------------------------------------------
-- 7. New auth user -> profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  linked text[];
begin
  select coalesce(array_agg(value), '{}')
  into linked
  from jsonb_array_elements_text(coalesce(meta -> 'linked_student_ids', '[]'::jsonb));

  insert into public.profiles (id, legacy_id, email, name, role, division, title, salutation, phone, linked_student_ids)
  values (
    new.id,
    coalesce(meta ->> 'legacy_id', 'usr-' || left(new.id::text, 8)),
    coalesce(new.email, meta ->> 'email', ''),
    coalesce(meta ->> 'name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(meta ->> 'role', 'PARENT'),
    coalesce(meta ->> 'division', 'ALL'),
    meta ->> 'title',
    meta ->> 'salutation',
    meta ->> 'phone',
    linked
  )
  on conflict (id) do update set
    email = excluded.email,
    name = excluded.name,
    role = excluded.role,
    division = excluded.division,
    title = excluded.title,
    salutation = excluded.salutation,
    phone = excluded.phone,
    linked_student_ids = excluded.linked_student_ids;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 8. One-time seeding from the portal's demo dataset
-- ---------------------------------------------------------------------------
create or replace function public.documents_is_empty()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.documents);
$$;

create or replace function public.seed_documents(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted integer;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  if not public.documents_is_empty() then
    return 0;
  end if;

  insert into public.documents (collection, record_id, division, owner_ids, data)
  select
    r ->> 'collection',
    r ->> 'record_id',
    nullif(r ->> 'division', ''),
    coalesce(
      (select array_agg(value) from jsonb_array_elements_text(coalesce(r -> 'owner_ids', '[]'::jsonb))),
      '{}'
    ),
    coalesce(r -> 'data', '{}'::jsonb)
  from jsonb_array_elements(p_rows) as r
  on conflict (collection, record_id) do nothing;

  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

grant execute on function public.documents_is_empty() to anon, authenticated;
grant execute on function public.seed_documents(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Fee categories (managed by admins/accountants)
-- ---------------------------------------------------------------------------
-- Stores the fee categories shown in the Fees & Payments section.
-- Each row represents one fee category with division-scoped pricing.
-- Visible to authenticated users; writable by admins/accountants.
-- Example data is seeded from the portal's demo dataset on first deploy.
-- ---------------------------------------------------------------------------

drop policy if exists fee_categories_select on public.documents;
create policy fee_categories_select on public.documents
  for select to authenticated
  using (
    collection = 'feeCategories'
    and public.current_role() in (
      'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'ACCOUNTANT', 'REGISTRAR'
    )
    and public.division_visible(division)
  );

drop policy if exists fee_categories_insert on public.documents;
create policy fee_categories_insert on public.documents
  for insert to authenticated
  with check (
    collection = 'feeCategories'
    and public.division_visible(division)
    and (public.current_role() in ('SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY') or public.current_role() = 'ACCOUNTANT')
  );

drop policy if exists fee_categories_update on public.documents;
create policy fee_categories_update on public.documents
  for update to authenticated
  using (
    collection = 'feeCategories'
    and public.division_visible(division)
    and (public.current_role() in ('SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY') or public.current_role() = 'ACCOUNTANT')
  )
  with check (
    collection = 'feeCategories'
    and public.division_visible(division)
    and (public.current_role() in ('SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY') or public.current_role() = 'ACCOUNTANT')
  );

drop policy if exists fee_categories_delete on public.documents;
create policy fee_categories_delete on public.documents
  for delete to authenticated
  using (
    collection = 'feeCategories'
    and public.division_visible(division)
    and (public.current_role() in ('SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY') or public.current_role() = 'ACCOUNTANT')
  );

-- ---------------------------------------------------------------------------
-- 11. AI tutor usage limits
-- ---------------------------------------------------------------------------
-- Server-side daily quota. The browser can never read or write this table; the
-- Edge Function calls `consume_tutor_question` with the signed-in user's JWT.
create table if not exists public.tutor_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  used integer not null default 0,
  primary key (user_id, day)
);

alter table public.tutor_usage enable row level security;
revoke all on public.tutor_usage from public, anon, authenticated;

-- Atomically consumes one tutor question for the caller and returns how many
-- are left today. Returns 0 when the limit is reached and -1 when there is no
-- authenticated caller.
create or replace function public.consume_tutor_question(max_per_day integer default 12)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  used_today integer;
begin
  if caller is null then
    return -1;
  end if;
  if max_per_day is null or max_per_day < 1 then
    max_per_day := 12;
  end if;

  insert into public.tutor_usage (user_id, day, used)
  values (caller, current_date, 0)
  on conflict (user_id, day) do nothing;

  select used into used_today
  from public.tutor_usage
  where user_id = caller and day = current_date
  for update;

  if used_today >= max_per_day then
    return 0;
  end if;

  update public.tutor_usage
  set used = used + 1
  where user_id = caller and day = current_date;

  return max_per_day - used_today - 1;
end;
$$;

revoke all on function public.consume_tutor_question(integer) from public, anon;
grant execute on function public.consume_tutor_question(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 12. Software owner platform console
-- ---------------------------------------------------------------------------
-- The software owner sits above every school tenant. These tables are only
-- readable and writable by a profile whose role is SOFTWARE_OWNER, so school
-- administrators (and the schools' own fee ledger) remain completely separate.
create or replace function public.is_software_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_role() = 'SOFTWARE_OWNER', false);
$$;

create table if not exists public.platform_schools (
  id text primary key,
  name text not null,
  short_name text not null,
  division text not null,
  admin_name text not null,
  admin_email text not null,
  phone text not null default '',
  address text not null default '',
  plan text not null check (plan in ('Basic', 'Starter', 'Premium', 'Professional')),
  subscription text not null check (subscription in ('Active', 'Trial', 'Past due', 'Suspended')),
  monthly_fee integer not null default 0,
  student_count integer not null default 0,
  active boolean not null default true,
  maintenance boolean not null default false,
  paystack_mode text not null default 'test' check (paystack_mode in ('test', 'live')),
  last_payment_at date,
  next_renewal date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.platform_schools enable row level security;

create table if not exists public.platform_school_keys (
  school_id text primary key references public.platform_schools(id) on delete cascade,
  test_public text not null default '',
  test_secret text not null default '',
  live_public text not null default '',
  live_secret text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.platform_school_keys enable row level security;

create table if not exists public.platform_audit (
  id text primary key,
  at timestamptz not null default now(),
  actor text not null default '',
  action text not null,
  scope text not null,
  tone text not null default 'sky' check (tone in ('emerald', 'red', 'sky', 'amber'))
);
create index if not exists platform_audit_at_idx on public.platform_audit (at desc);
alter table public.platform_audit enable row level security;

create table if not exists public.platform_invoices (
  id text primary key,
  school_id text not null references public.platform_schools(id) on delete cascade,
  school_name text not null,
  amount integer not null default 0,
  period text not null,
  reference text not null,
  status text not null default 'Paid' check (status in ('Paid', 'Pending', 'Failed')),
  paid_at date not null default current_date
);
create index if not exists platform_invoices_paid_at_idx on public.platform_invoices (paid_at desc);
alter table public.platform_invoices enable row level security;

create table if not exists public.platform_settings (
  id text primary key default 'owner',
  mode text not null default 'live' check (mode in ('test', 'live')),
  test_public text not null default '',
  test_secret text not null default '',
  live_public text not null default '',
  live_secret text not null default '',
  support_email text not null default '',
  support_phone text not null default '',
  address text not null default '',
  notice text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;

-- Ensure the contact columns exist on databases created before they were added.
alter table public.platform_schools add column if not exists phone text not null default '';
alter table public.platform_schools add column if not exists address text not null default '';
alter table public.platform_settings add column if not exists address text not null default '';

-- Subscription tiers: Basic -> Starter -> Premium -> Professional. Legacy
-- Standard tenants migrate to Starter before the constraint is tightened.
update public.platform_schools set plan = 'Starter' where plan = 'Standard';
alter table public.platform_schools drop constraint if exists platform_schools_plan_check;
alter table public.platform_schools
  add constraint platform_schools_plan_check
  check (plan in ('Basic', 'Starter', 'Premium', 'Professional'));

drop trigger if exists platform_schools_set_updated_at on public.platform_schools;
create trigger platform_schools_set_updated_at
  before update on public.platform_schools
  for each row execute function public.set_updated_at();

drop trigger if exists platform_school_keys_set_updated_at on public.platform_school_keys;
create trigger platform_school_keys_set_updated_at
  before update on public.platform_school_keys
  for each row execute function public.set_updated_at();

drop trigger if exists platform_settings_set_updated_at on public.platform_settings;
create trigger platform_settings_set_updated_at
  before update on public.platform_settings
  for each row execute function public.set_updated_at();

-- Owner-only RLS. `for all` covers select, insert, update and delete.
drop policy if exists platform_schools_owner on public.platform_schools;
create policy platform_schools_owner on public.platform_schools
  for all to authenticated
  using (public.is_software_owner())
  with check (public.is_software_owner());

drop policy if exists platform_school_keys_owner on public.platform_school_keys;
create policy platform_school_keys_owner on public.platform_school_keys
  for all to authenticated
  using (public.is_software_owner())
  with check (public.is_software_owner());

drop policy if exists platform_audit_owner on public.platform_audit;
create policy platform_audit_owner on public.platform_audit
  for all to authenticated
  using (public.is_software_owner())
  with check (public.is_software_owner());

drop policy if exists platform_invoices_owner on public.platform_invoices;
create policy platform_invoices_owner on public.platform_invoices
  for all to authenticated
  using (public.is_software_owner())
  with check (public.is_software_owner());

drop policy if exists platform_settings_owner on public.platform_settings;
create policy platform_settings_owner on public.platform_settings
  for all to authenticated
  using (public.is_software_owner())
  with check (public.is_software_owner());

grant select, insert, update, delete on public.platform_schools to authenticated;
grant select, insert, update, delete on public.platform_school_keys to authenticated;
grant select, insert, update, delete on public.platform_audit to authenticated;
grant select, insert, update, delete on public.platform_invoices to authenticated;
grant select, insert, update, delete on public.platform_settings to authenticated;

grant all on public.platform_schools to service_role;
grant all on public.platform_school_keys to service_role;
grant all on public.platform_audit to service_role;
grant all on public.platform_invoices to service_role;
grant all on public.platform_settings to service_role;

-- ---------------------------------------------------------------------------
-- 13. School-admin subscription access (read own tenant, pay own invoice)
-- ---------------------------------------------------------------------------
-- A school's own administrators may read that tenant's subscription and
-- invoices so they can settle the software bill from their portal. All writes
-- go through `record_school_subscription_payment`, which verifies the caller is
-- bound to the school; no school admin can touch keys, settings or other
-- tenants.
create table if not exists public.platform_school_admins (
  school_id text not null references public.platform_schools(id) on delete cascade,
  email text not null,
  primary key (school_id, email)
);
alter table public.platform_school_admins enable row level security;

create or replace function public.is_school_admin(target text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_schools s
    left join public.platform_school_admins m
      on m.school_id = s.id
     and lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    where s.id = target
      and (
        lower(s.admin_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or m.school_id is not null
      )
  );
$$;

-- Keep the admin binding in sync whenever a tenant is created or re-assigned.
create or replace function public.sync_platform_school_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.admin_email is not null and length(trim(new.admin_email)) > 0 then
    insert into public.platform_school_admins (school_id, email)
    values (new.id, lower(trim(new.admin_email)))
    on conflict (school_id, email) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists platform_schools_sync_admin on public.platform_schools;
create trigger platform_schools_sync_admin
  after insert or update of admin_email on public.platform_schools
  for each row execute function public.sync_platform_school_admin();

-- Backfill the binding for schools that already exist, plus the shared group
-- administrator account that oversees both King of Kings campuses.
insert into public.platform_school_admins (school_id, email)
select s.id, lower(trim(s.admin_email))
from public.platform_schools s
where length(trim(s.admin_email)) > 0
on conflict (school_id, email) do nothing;

insert into public.platform_school_admins (school_id, email)
select s.id, lower(alias.email)
from public.platform_schools s
cross join (values ('admin@kingofkings.sch.ng')) as alias(email)
where s.id in ('ssch-kok-primary', 'ssch-kok-high')
on conflict (school_id, email) do nothing;

-- Per-school feature overrides. A missing row means "follow the school's
-- plan"; enabled=true explicitly grants a feature and enabled=false explicitly
-- removes one. The platform owner can add or remove any school feature for any
-- tenant without changing that tenant's plan tier.
create table if not exists public.platform_school_features (
  school_id text not null references public.platform_schools(id) on delete cascade,
  feature text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (school_id, feature)
);
alter table public.platform_school_features enable row level security;

drop trigger if exists platform_school_features_set_updated_at on public.platform_school_features;
create trigger platform_school_features_set_updated_at
  before update on public.platform_school_features
  for each row execute function public.set_updated_at();

drop policy if exists platform_school_features_owner on public.platform_school_features;
create policy platform_school_features_owner on public.platform_school_features
  for all to authenticated
  using (public.is_software_owner())
  with check (public.is_software_owner());

drop policy if exists platform_school_features_school_admin_read on public.platform_school_features;
create policy platform_school_features_school_admin_read on public.platform_school_features
  for select to authenticated
  using (public.is_school_admin(school_id));

grant select, insert, update, delete on public.platform_school_features to authenticated;
grant all on public.platform_school_features to service_role;

drop policy if exists platform_schools_school_admin_read on public.platform_schools;
create policy platform_schools_school_admin_read on public.platform_schools
  for select to authenticated
  using (public.is_school_admin(id));

drop policy if exists platform_invoices_school_admin_read on public.platform_invoices;
create policy platform_invoices_school_admin_read on public.platform_invoices
  for select to authenticated
  using (public.is_school_admin(school_id));

-- Only the non-secret payment config is exposed to school admins.
create or replace function public.platform_public_config()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_software_owner() or exists (
      select 1
      from public.platform_school_admins m
      where lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    then coalesce(
      (
        select jsonb_build_object(
          'mode', mode,
          'testPublicKey', test_public,
          'livePublicKey', live_public,
          'supportEmail', support_email,
          'supportPhone', support_phone,
          'notice', notice
        )
        from public.platform_settings
        where id = 'owner'
      ),
      '{}'::jsonb
    )
    else '{}'::jsonb
  end;
$$;
grant execute on function public.platform_public_config() to authenticated;

create or replace function public.record_school_subscription_payment(
  p_school_id text,
  p_amount integer,
  p_reference text,
  p_method text default 'Paystack'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school public.platform_schools;
  v_existing public.platform_invoices;
  v_period text;
  v_invoice_id text;
  v_next date;
  v_actor text;
begin
  if not public.is_school_admin(p_school_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  if p_reference is null or length(trim(p_reference)) < 6 then
    raise exception 'invalid_reference' using errcode = '22023';
  end if;

  select * into v_existing
  from public.platform_invoices
  where reference = trim(p_reference)
  limit 1;
  if found then
    return jsonb_build_object(
      'ok', true,
      'alreadyRecorded', true,
      'invoice_id', v_existing.id,
      'reference', v_existing.reference,
      'amount', v_existing.amount
    );
  end if;

  select * into v_school
  from public.platform_schools
  where id = p_school_id
  for update;
  if not found then
    raise exception 'school_not_found' using errcode = 'P0002';
  end if;

  v_period := to_char(now(), 'FMMonth YYYY');
  v_invoice_id := 'inv-' || replace(gen_random_uuid()::text, '-', '');
  v_actor := coalesce(nullif(auth.jwt() ->> 'email', ''), 'School Administrator');
  v_next := (greatest(coalesce(v_school.next_renewal, current_date), current_date) + interval '1 month')::date;

  insert into public.platform_invoices (id, school_id, school_name, amount, period, reference, status, paid_at)
  values (v_invoice_id, v_school.id, v_school.name, p_amount, v_period, trim(p_reference), 'Paid', current_date);

  update public.platform_schools
    set subscription = 'Active',
        last_payment_at = current_date,
        next_renewal = v_next
    where id = v_school.id;

  insert into public.platform_audit (id, at, actor, action, scope, tone)
  values (
    'aud-' || replace(gen_random_uuid()::text, '-', ''),
    now(),
    v_actor,
    'Paid subscription of ₦' || to_char(p_amount, 'FM999G999G999') || ' via ' || coalesce(nullif(trim(p_method), ''), 'Paystack'),
    v_school.name,
    'emerald'
  );

  return jsonb_build_object(
    'ok', true,
    'invoice_id', v_invoice_id,
    'reference', trim(p_reference),
    'amount', p_amount,
    'period', v_period,
    'next_renewal', v_next
  );
end;
$$;
grant execute on function public.record_school_subscription_payment(text, integer, text, text) to authenticated;

-- Resolve the signed-in portal user's school plan(s) and feature overrides.
-- Explicit tenant admin bindings (platform_school_admins / admin_email) win.
-- Otherwise users are matched by email domain, narrowed by the profile's
-- division when the domain spans multiple campuses (e.g. Nursery & Primary vs
-- High School on the shared kingofkings.sch.ng domain). Returns only
-- non-secret plan metadata; the client applies the canonical feature matrix.
create or replace function public.my_school_entitlements()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_domain text;
  v_division text := 'ALL';
  v_schools jsonb;
  v_overrides jsonb;
begin
  if v_email = '' then
    return jsonb_build_object('schools', '[]'::jsonb, 'overrides', '[]'::jsonb);
  end if;

  v_domain := split_part(v_email, '@', 2);

  select upper(coalesce(p.division, 'ALL'))
  into v_division
  from public.profiles p
  where p.id = auth.uid()
     or lower(p.email) = v_email
  order by (p.id = auth.uid()) desc
  limit 1;
  v_division := coalesce(v_division, 'ALL');

  with explicit as (
    select distinct
      s.id,
      s.name,
      s.short_name,
      s.division,
      s.admin_email,
      s.plan,
      s.subscription,
      s.active
    from public.platform_schools s
    where lower(s.admin_email) = v_email
       or exists (
         select 1
         from public.platform_school_admins m
         where m.school_id = s.id
           and lower(m.email) = v_email
       )
  ),
  domain_matches as (
    select distinct
      s.id,
      s.name,
      s.short_name,
      s.division,
      s.admin_email,
      s.plan,
      s.subscription,
      s.active
    from public.platform_schools s
    where v_domain <> ''
      and lower(split_part(s.admin_email, '@', 2)) = v_domain
  ),
  matched as (
    select * from explicit
    union
    select d.*
    from domain_matches d
    where not exists (select 1 from explicit)
      and (
        v_division = 'ALL'
        or (v_division = 'HIGH_SCHOOL'
            and (lower(d.division) like '%high%' or lower(d.division) like '%secondary%'))
        or (v_division = 'NURSERY_PRIMARY'
            and (lower(d.division) like '%nursery%' or lower(d.division) like '%primary%'))
        or not exists (
          select 1
          from domain_matches d2
          where (v_division = 'HIGH_SCHOOL'
                 and (lower(d2.division) like '%high%' or lower(d2.division) like '%secondary%'))
             or (v_division = 'NURSERY_PRIMARY'
                 and (lower(d2.division) like '%nursery%' or lower(d2.division) like '%primary%'))
        )
      )
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'name', name,
        'shortName', short_name,
        'division', division,
        'adminEmail', admin_email,
        'plan', plan,
        'subscription', subscription,
        'active', active
      )
      order by id
    ),
    '[]'::jsonb
  )
  into v_schools
  from matched;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'schoolId', f.school_id,
        'feature', f.feature,
        'enabled', f.enabled
      )
      order by f.school_id, f.feature
    ),
    '[]'::jsonb
  )
  into v_overrides
  from public.platform_school_features f
  where f.school_id in (
    select value ->> 'id' from jsonb_array_elements(v_schools)
  );

  return jsonb_build_object('schools', v_schools, 'overrides', v_overrides);
end;
$$;
revoke execute on function public.my_school_entitlements() from public;
grant execute on function public.my_school_entitlements() to authenticated;

-- School-level Paystack checkout config for pupil fees. Each King of Kings
-- campus (Nursery & Primary / High School) keeps its own keys in
-- platform_school_keys; the client needs only the public keys, never secrets.
create or replace function public.school_fee_payment_config(p_student_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_division text;
  v_school public.platform_schools;
  v_keys public.platform_school_keys;
begin
  if auth.uid() is null then
    return null;
  end if;

  select d.division into v_division
  from public.documents d
  where d.collection = 'students' and d.record_id = p_student_id
  limit 1;

  if v_division is null then
    return null;
  end if;

  select s.* into v_school
  from public.platform_schools s
  where s.active
    and (
      lower(s.admin_email) like '%@kingofkings.sch.ng'
      or s.id in ('ssch-kok-primary', 'ssch-kok-high')
      or lower(s.name) like 'king of kings%'
    )
    and case
      when v_division = 'NURSERY_PRIMARY' then
        (lower(s.division) like '%primary%' or lower(s.division) like '%nursery%')
        and lower(s.division) not like '%high%'
        and lower(s.division) not like '%secondary%'
      when v_division = 'HIGH_SCHOOL' then
        lower(s.division) like '%high%' or lower(s.division) like '%secondary%'
      else false
    end
  order by s.id
  limit 1;

  if not found then
    return null;
  end if;

  select k.* into v_keys
  from public.platform_school_keys k
  where k.school_id = v_school.id;

  return jsonb_build_object(
    'schoolId', v_school.id,
    'schoolName', v_school.name,
    'mode', case when v_school.paystack_mode = 'live' then 'live' else 'test' end,
    'testPublicKey', coalesce(v_keys.test_public, ''),
    'livePublicKey', coalesce(v_keys.live_public, '')
  );
end;
$$;
revoke execute on function public.school_fee_payment_config(text) from public;
grant execute on function public.school_fee_payment_config(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 13b. Private payment evidence storage
-- ---------------------------------------------------------------------------
-- Receipts and transfer screenshots attached during fee payments live in a
-- private Supabase Storage bucket under <studentId>/<reference>/<filename>.
-- Families may upload/read evidence only for linked pupils; finance staff who
-- can read/manage payments can review it. The portal opens short-lived signed
-- URLs instead of exposing the bucket publicly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-evidence',
  'payment-evidence',
  false,
  10485760,
  array[
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'image/gif', 'image/heic', 'image/heif'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists payment_evidence_select on storage.objects;
create policy payment_evidence_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-evidence'
    and (
      (
        public.is_family()
        and (storage.foldername(name))[1] = any (public.current_linked_ids())
      )
      or (public.is_staff() and (public.can_read('payments') or public.can_manage('paymentApprovals')))
    )
  );

drop policy if exists payment_evidence_insert on storage.objects;
create policy payment_evidence_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-evidence'
    and (
      (
        public.is_family()
        and (storage.foldername(name))[1] = any (public.current_linked_ids())
      )
      or (public.is_staff() and public.can_manage('payments'))
    )
  );

drop policy if exists payment_evidence_delete on storage.objects;
create policy payment_evidence_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'payment-evidence'
    and public.is_staff()
    and public.can_manage('payments')
  );

-- ---------------------------------------------------------------------------
-- 13c. Student promotion engine
-- ---------------------------------------------------------------------------
-- End-of-session promotion is validated and written atomically on the server.
-- The client sends only student ids and the target session; the destination
-- class is always derived here from the canonical class progression. Primary 6
-- transitions into JSS 1 at the High School, and SSS 3 is marked Graduated.
-- Promotion history is stored on each pupil so repeating the same session is a
-- no-op and parents/staff can audit the move.
create or replace function public.promote_students(
  p_student_ids text[],
  p_target_session text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
  v_actor_division text;
  v_actor_name text;
  v_actor_email text;
  v_session text := btrim(coalesce(p_target_session, ''));
  v_rec record;
  v_payload jsonb;
  v_history jsonb;
  v_old_class text;
  v_mapped_class text;
  v_next_class text;
  v_old_division text;
  v_expected_division text;
  v_next_division text;
  v_graduated boolean;
  v_already boolean;
  v_now timestamptz := now();
  v_now_iso text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_today text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD');
  v_updated jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
  v_ids text[];
begin
  if v_actor_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select p.role, p.division, p.name, p.email
    into v_actor_role, v_actor_division, v_actor_name, v_actor_email
  from public.profiles p
  where p.id = v_actor_id;

  if v_actor_role is null
     or v_actor_role not in (
       'SUPER_ADMIN', 'ADMIN', 'ADMIN_PRIMARY', 'ADMIN_SECONDARY', 'REGISTRAR'
     ) then
    raise exception 'not allowed to promote students' using errcode = '42501';
  end if;

  if v_session = '' or char_length(v_session) > 80 then
    raise exception 'a valid target session is required' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct id), '{}'::text[])
    into v_ids
  from unnest(coalesce(p_student_ids, '{}'::text[])) as id
  where nullif(btrim(id), '') is not null;

  if coalesce(cardinality(v_ids), 0) = 0 then
    raise exception 'select at least one student to promote' using errcode = '22023';
  end if;
  if cardinality(v_ids) > 5000 then
    raise exception 'too many students selected for one promotion' using errcode = '22023';
  end if;

  for v_rec in
    select d.record_id, d.division, d.data
    from public.documents d
    where d.collection = 'students'
      and d.record_id = any(v_ids)
    order by d.record_id
    for update
  loop
    v_payload := coalesce(v_rec.data, '{}'::jsonb);
    v_old_class := v_payload ->> 'className';
    v_old_division := coalesce(nullif(v_rec.division, ''), nullif(v_payload ->> 'division', ''));

    if coalesce(v_actor_division, '') <> 'ALL' and v_old_division is distinct from v_actor_division then
      raise exception 'not allowed to promote students outside your division' using errcode = '42501';
    end if;

    if coalesce(v_payload ->> 'status', '') <> 'Active' then
      v_skipped := v_skipped || jsonb_build_object('id', v_rec.record_id, 'reason', 'Not an active student');
      continue;
    end if;

    v_history := case
      when jsonb_typeof(v_payload -> 'promotionHistory') = 'array'
        then v_payload -> 'promotionHistory'
      else '[]'::jsonb
    end;

    select exists (
      select 1
      from jsonb_array_elements(v_history) h
      where lower(btrim(coalesce(h ->> 'session', ''))) = lower(v_session)
    ) into v_already;

    if v_already then
      v_skipped := v_skipped || jsonb_build_object('id', v_rec.record_id, 'reason', 'Already promoted for this session');
      continue;
    end if;

    v_mapped_class := case v_old_class
      when 'Nursery 1' then 'Nursery 2'
      when 'Nursery 2' then 'Kindergarten'
      when 'Kindergarten' then 'Primary 1'
      when 'Primary 1' then 'Primary 2'
      when 'Primary 2' then 'Primary 3'
      when 'Primary 3' then 'Primary 4'
      when 'Primary 4' then 'Primary 5'
      when 'Primary 5' then 'Primary 6'
      when 'Primary 6' then 'JSS 1'
      when 'JSS 1' then 'JSS 2'
      when 'JSS 2' then 'JSS 3'
      when 'JSS 3' then 'SSS 1'
      when 'SSS 1' then 'SSS 2'
      when 'SSS 2' then 'SSS 3'
      when 'SSS 3' then 'Graduated'
      else null
    end;

    if v_mapped_class is null then
      v_skipped := v_skipped || jsonb_build_object('id', v_rec.record_id, 'reason', 'Class is not in the promotion progression');
      continue;
    end if;

    v_expected_division := case
      when v_old_class in ('JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3') then 'HIGH_SCHOOL'
      else 'NURSERY_PRIMARY'
    end;
    if v_old_division is distinct from v_expected_division then
      v_skipped := v_skipped || jsonb_build_object('id', v_rec.record_id, 'reason', 'Class and division do not match');
      continue;
    end if;

    v_graduated := v_mapped_class = 'Graduated';
    if v_graduated then
      v_next_class := v_old_class;
      v_next_division := v_old_division;
    elsif v_old_class = 'Primary 6' then
      v_next_class := 'JSS 1';
      v_next_division := 'HIGH_SCHOOL';
    else
      v_next_class := v_mapped_class;
      v_next_division := v_old_division;
    end if;

    v_history := v_history || jsonb_build_object(
      'session', v_session,
      'at', v_now_iso,
      'fromClass', v_old_class,
      'toClass', v_mapped_class,
      'fromDivision', v_old_division,
      'toDivision', v_next_division,
      'outcome', case when v_graduated then 'Graduated' else 'Promoted' end,
      'by', coalesce(nullif(v_actor_name, ''), nullif(v_actor_email, ''), v_actor_id::text),
      'byEmail', coalesce(v_actor_email, '')
    );

    v_payload := v_payload || jsonb_build_object(
      'className', v_next_class,
      'division', v_next_division,
      'promotionHistory', v_history,
      'lastPromotedSession', v_session,
      'lastPromotionAt', v_now_iso
    );

    if v_graduated then
      v_payload := v_payload || jsonb_build_object(
        'status', 'Graduated',
        'graduatedAt', v_today
      );
    end if;

    update public.documents d
       set data = v_payload,
           division = v_next_division,
           updated_at = v_now
     where d.collection = 'students'
       and d.record_id = v_rec.record_id;

    v_updated := v_updated || jsonb_build_object('id', v_rec.record_id, 'data', v_payload);
  end loop;

  return jsonb_build_object(
    'ok', true,
    'session', v_session,
    'updated', v_updated,
    'skipped', v_skipped
  );
end;
$$;

revoke execute on function public.promote_students(text[], text) from public, anon;
grant execute on function public.promote_students(text[], text) to authenticated;

-- ---------------------------------------------------------------------------
-- 14. Verification queries (unchanged)
-- ---------------------------------------------------------------------------
-- select collection, count(*) from public.documents group by collection order by 1;
-- select * from public.profiles order by role;
