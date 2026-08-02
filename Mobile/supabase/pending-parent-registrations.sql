-- Separates parent account signup from child registration and supports
-- linked parent accounts plus standalone email/phone contacts.
-- Run this once in the Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

alter type public.student_status add value if not exists 'pending';

create table if not exists public.student_contacts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  full_name text,
  email text,
  phone_number text,
  relationship text not null default 'Secondary contact',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint student_contacts_has_contact check (
    nullif(trim(coalesce(email, '')), '') is not null
    or nullif(trim(coalesce(phone_number, '')), '') is not null
  )
);

alter table public.student_contacts enable row level security;

create or replace function public.current_user_role()
returns user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.can_view_student(target_student_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.students
    left join public.classes on classes.id = students.class_id
    where students.id = target_student_id
      and (
        exists (
          select 1
          from public.profiles
          where profiles.id = auth.uid()
            and profiles.role in ('director', 'admin')
        )
        or students.parent_id = auth.uid()
        or classes.teacher_id = auth.uid()
        or exists (
          select 1
          from public.student_parents
          where student_parents.student_id = students.id
            and student_parents.parent_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.is_primary_parent_of_student(target_student_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.students
    where students.id = target_student_id
      and students.parent_id = auth.uid()
  );
$$;

revoke all on function public.can_view_student(uuid) from public;
revoke all on function public.is_primary_parent_of_student(uuid) from public;
grant execute on function public.can_view_student(uuid) to authenticated;
grant execute on function public.is_primary_parent_of_student(uuid) to authenticated;

drop policy if exists "Users can view relevant student contacts" on public.student_contacts;
drop policy if exists "Parents can add contacts to their children" on public.student_contacts;
drop policy if exists "Directors and admins can manage student contacts" on public.student_contacts;

create policy "Users can view relevant student contacts"
  on public.student_contacts
  for select
  using (public.can_view_student(student_id));

create policy "Parents can add contacts to their children"
  on public.student_contacts
  for insert
  with check (
    created_by = auth.uid()
    and public.is_primary_parent_of_student(student_id)
  );

create policy "Directors and admins can manage student contacts"
  on public.student_contacts
  for all
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

grant select, insert, update, delete on public.student_contacts to authenticated;

drop policy if exists "Parents can create their own profile" on public.profiles;
drop policy if exists "Parents can update their own profile" on public.profiles;
drop policy if exists "Directors and admins can approve parent profiles" on public.profiles;

create policy "Parents can create their own profile"
  on public.profiles
  for insert
  with check (
    id = auth.uid()
    and role = 'parent'
    and is_active = false
  );

create policy "Directors and admins can approve parent profiles"
  on public.profiles
  for update
  using (
    public.current_user_role() in ('director', 'admin')
    and role = 'parent'
  )
  with check (
    public.current_user_role() in ('director', 'admin')
    and role = 'parent'
  );

drop policy if exists "Parents can register their own children" on public.students;
drop policy if exists "Directors and admins can create students" on public.students;
drop policy if exists "Directors and admins can manage students" on public.students;

create policy "Parents can register their own children"
  on public.students
  for insert
  with check (
    parent_id = auth.uid()
    and status::text = 'pending'
    and exists (
      select 1
      from public.profiles
      where profiles.id = auth.uid()
        and profiles.role = 'parent'
        and profiles.is_active = true
    )
  );

create policy "Directors and admins can create students"
  on public.students
  for insert
  with check (public.current_user_role() in ('director', 'admin'));

create policy "Directors and admins can manage students"
  on public.students
  for update
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

drop function if exists public.approve_parent_registration(uuid);

create or replace function public.approve_parent_profile(target_parent_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  affected_rows integer;
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can approve parent accounts.';
  end if;

  update public.profiles
  set is_active = true
  where id = target_parent_id
    and role = 'parent';

  get diagnostics affected_rows = row_count;

  if affected_rows = 0 then
    raise exception 'Pending parent profile was not found.';
  end if;
end;
$$;

create or replace function public.approve_child_registration(target_student_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  affected_rows integer;
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can approve student registrations.';
  end if;

  update public.students
  set status = 'active'
  where id = target_student_id
    and status::text = 'pending';

  get diagnostics affected_rows = row_count;

  if affected_rows = 0 then
    raise exception 'Pending student registration was not found.';
  end if;
end;
$$;

create or replace function public.active_parent_exists_by_identifier(
  target_identifier text
)
returns boolean
language sql
security definer
set search_path = public, auth
stable
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.profiles
      join auth.users on users.id = profiles.id
      where profiles.role = 'parent'
        and profiles.is_active = true
        and (
          lower(coalesce(users.email, '')) = lower(trim(target_identifier))
          or (
            position('@' in target_identifier) = 0
            and nullif(
              regexp_replace(coalesce(profiles.phone_number, ''), '[^0-9+]', '', 'g'),
              ''
            ) is not null
            and nullif(
              regexp_replace(trim(target_identifier), '[^0-9+]', '', 'g'),
              ''
            ) is not null
            and regexp_replace(coalesce(profiles.phone_number, ''), '[^0-9+]', '', 'g')
              = regexp_replace(trim(target_identifier), '[^0-9+]', '', 'g')
          )
        )
    );
$$;

drop function if exists public.link_secondary_parent_by_identifier(uuid, text);

create function public.link_secondary_parent_by_identifier(
  target_student_id uuid,
  target_identifier text
)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  secondary_parent_id uuid;
  normalized_identifier text;
begin
  if not (
    public.is_primary_parent_of_student(target_student_id)
    or coalesce(public.current_user_role() in ('director', 'admin'), false)
  ) then
    raise exception 'You can only add contacts for your own student.';
  end if;

  normalized_identifier := lower(trim(target_identifier));

  select profiles.id into secondary_parent_id
  from public.profiles
  join auth.users on users.id = profiles.id
  where profiles.role = 'parent'
    and profiles.is_active = true
    and (
      lower(coalesce(users.email, '')) = normalized_identifier
      or (
        position('@' in target_identifier) = 0
        and
        nullif(
          regexp_replace(coalesce(profiles.phone_number, ''), '[^0-9+]', '', 'g'),
          ''
        ) is not null
        and nullif(
          regexp_replace(trim(target_identifier), '[^0-9+]', '', 'g'),
          ''
        ) is not null
        and regexp_replace(coalesce(profiles.phone_number, ''), '[^0-9+]', '', 'g')
          = regexp_replace(trim(target_identifier), '[^0-9+]', '', 'g')
      )
    )
  limit 1;

  if secondary_parent_id is null then
    return false;
  end if;

  if secondary_parent_id = (
    select students.parent_id
    from public.students
    where students.id = target_student_id
  ) then
    return true;
  end if;

  insert into public.student_parents (
    student_id,
    parent_id,
    relationship,
    is_primary
  )
  values (
    target_student_id,
    secondary_parent_id,
    'Secondary contact',
    false
  )
  on conflict (student_id, parent_id) do nothing;

  return true;
end;
$$;

revoke all on function public.approve_parent_profile(uuid) from public;
revoke all on function public.approve_child_registration(uuid) from public;
revoke all on function public.active_parent_exists_by_identifier(text) from public;
revoke all on function public.link_secondary_parent_by_identifier(uuid, text) from public;
grant execute on function public.approve_parent_profile(uuid) to authenticated;
grant execute on function public.approve_child_registration(uuid) to authenticated;
grant execute on function public.active_parent_exists_by_identifier(text) to authenticated;
grant execute on function public.link_secondary_parent_by_identifier(uuid, text) to authenticated;
