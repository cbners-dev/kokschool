-- Batch 1 backport from Treasure-Gold: formal titles (salutation) for parents
-- and staff, plus server-side class-scoped announcement guards.
-- Run against the KOK Supabase project only. Safe to re-run (idempotent).

begin;

alter table public.profiles add column if not exists salutation text;

-- Users may edit only their own display fields. Role, division and linked
-- children stay under administrator control.
revoke update on public.profiles from authenticated;
grant update (name, title, salutation, phone, avatar_url, signature_url)
  on public.profiles to authenticated;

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

commit;
