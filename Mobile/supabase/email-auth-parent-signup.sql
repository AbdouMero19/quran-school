-- Email/password auth and many-to-many parent/student links.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.
-- Then run pending-parent-registrations.sql for the current approval/contact flow.

alter type public.student_status add value if not exists 'pending';

create table if not exists public.student_parents (
  student_id uuid not null references public.students(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  relationship text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (student_id, parent_id)
);

insert into public.student_parents (student_id, parent_id, relationship, is_primary)
select students.id, students.parent_id, 'Primary parent', true
from public.students
where students.parent_id is not null
on conflict (student_id, parent_id) do nothing;

alter table public.student_parents enable row level security;

create or replace function public.current_user_role()
returns user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- These helpers run as the migration owner so cross-table RLS checks do not
-- make the students and student_parents policies call each other recursively.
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

drop policy if exists "Users can view relevant student parent links" on public.student_parents;
drop policy if exists "Parents can link themselves to their students" on public.student_parents;
drop policy if exists "Directors and admins can manage student parent links" on public.student_parents;

create policy "Users can view relevant student parent links"
  on public.student_parents
  for select
  using (
    parent_id = auth.uid()
    or public.can_view_student(student_id)
  );

create policy "Parents can link themselves to their students"
  on public.student_parents
  for insert
  with check (
    parent_id = auth.uid()
    and public.is_primary_parent_of_student(student_id)
  );

create policy "Directors and admins can manage student parent links"
  on public.student_parents
  for all
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Parents can create their own profile" on public.profiles;
drop policy if exists "Parents can update their own profile" on public.profiles;

create policy "Users can view own profile"
  on public.profiles
  for select
  using (id = auth.uid());

create policy "Parents can create their own profile"
  on public.profiles
  for insert
  with check (id = auth.uid() and role = 'parent' and is_active = false);

drop policy if exists "Directors and admins can approve parent profiles" on public.profiles;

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
drop policy if exists "Users can view linked students" on public.students;
drop policy if exists "Directors and admins can create students" on public.students;
drop policy if exists "Directors and admins can manage students" on public.students;

create policy "Parents can register their own children"
  on public.students
  for insert
  with check (parent_id = auth.uid() and status::text = 'pending');

create policy "Directors and admins can create students"
  on public.students
  for insert
  with check (public.current_user_role() in ('director', 'admin'));

create policy "Directors and admins can manage students"
  on public.students
  for update
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

create policy "Users can view linked students"
  on public.students
  for select
  using (public.can_view_student(id));

create or replace function public.approve_parent_registration(target_student_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  registration_parent_id uuid;
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can approve registrations.';
  end if;

  select students.parent_id into registration_parent_id
  from public.students
  where students.id = target_student_id;

  if registration_parent_id is null then
    raise exception 'Student registration was not found.';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = registration_parent_id
      and profiles.role = 'parent'
  ) then
    raise exception 'The primary parent profile was not found.';
  end if;

  update public.profiles
  set is_active = true
  where id = registration_parent_id
    and role = 'parent';

  update public.students
  set status = 'active'
  where id = target_student_id;
end;
$$;

revoke all on function public.approve_parent_registration(uuid) from public;
grant execute on function public.approve_parent_registration(uuid) to authenticated;

create or replace function public.link_secondary_parent_by_email(
  target_student_id uuid,
  target_email text
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  secondary_parent_id uuid;
begin
  if not exists (
    select 1
    from public.student_parents
    where student_id = target_student_id
      and parent_id = auth.uid()
  ) then
    raise exception 'You can only add contacts for your own student.';
  end if;

  select profiles.id into secondary_parent_id
  from public.profiles
  join auth.users on users.id = profiles.id
  where profiles.role = 'parent'
    and profiles.is_active = true
    and lower(users.email) = lower(target_email)
  limit 1;

  if secondary_parent_id is null then
    raise exception 'No parent account found with that email address.';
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
end;
$$;
