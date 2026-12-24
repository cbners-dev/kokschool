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
    'quizzes', 'readingResources', 'badges', 'rewards', 'competitions',
    'competitionScores', 'devotionals', 'characterChallenges', 'settings'
  ]::text[];
$$;

create or replace function public.family_write_collections()
returns text[]
language sql
immutable
as $$
  select array[
    'submissions', 'quizAttempts', 'readingSubmissions', 'characterEntries',
    'redemptions', 'pointEntries'
  ]::text[];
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
    when 'REGISTRAR' then coll in ('applications', 'students', 'enquiries', 'announcements')
    when 'ACCOUNTANT' then coll in ('students', 'payments', 'announcements')
    when 'LIBRARIAN' then coll in ('resources', 'announcements')
    when 'TEACHER' then coll in (
      'announcements', 'materials', 'timetable', 'assignments', 'quizzes',
      'readingResources', 'results', 'attendance', 'competitions',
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
        'students', 'payments', 'feeCategories', 'announcements', 'settings'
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
      public.is_family()
      and (
        (
          owner_ids && public.current_linked_ids()
          -- Fee records belong to the parent, not the student account.
          and not (collection = 'payments' and public.current_role() = 'STUDENT')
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
      public.is_family()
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
    or (public.is_family() and collection in ('resources', 'rewards'))
  )
  with check (
    (public.is_admin() and collection <> 'paymentSecrets')
    or (public.is_staff() and public.can_manage(collection) and public.division_visible(division))
    or (public.is_family() and collection in ('resources', 'rewards'))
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
-- 12. Verification queries (unchanged)
-- ---------------------------------------------------------------------------
-- select collection, count(*) from public.documents group by collection order by 1;
-- select * from public.profiles order by role;
