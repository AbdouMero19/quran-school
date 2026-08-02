-- Adds phased student registration fields and protected medical information.
-- Run this once in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.
-- Run it after the existing parent signup, student RLS, and contact migrations.

alter table public.students
  add column if not exists government_school_level text,
  add column if not exists orphan_status text,
  add column if not exists parents_marital_status text,
  add column if not exists address text;

alter table public.students alter column parent_id drop not null;

alter table public.students
  drop constraint if exists students_government_school_level_check;

alter table public.students
  add constraint students_government_school_level_check check (
    government_school_level is null
    or government_school_level in (
      'primary',
      'secondary',
      'high_school',
      'college',
      'other'
    )
  );

alter table public.students
  drop constraint if exists students_orphan_status_check;
alter table public.students
  add constraint students_orphan_status_check check (
    orphan_status is null
    or orphan_status in (
      'not_orphaned',
      'father_deceased',
      'mother_deceased',
      'both_deceased'
    )
  );

alter table public.students
  drop constraint if exists students_parents_marital_status_check;
alter table public.students
  add constraint students_parents_marital_status_check check (
    parents_marital_status is null
    or parents_marital_status in (
      'together',
      'divorced',
      'separated',
      'other',
      'not_provided'
    )
  );

alter table public.student_contacts
  add column if not exists is_primary boolean not null default false;

create table if not exists public.student_medical_information (
  student_id uuid primary key references public.students(id) on delete cascade,
  no_medical_information boolean not null default false,
  allergies text,
  chronic_conditions text,
  regular_medication text,
  support_needs text,
  emergency_instructions text,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_medical_information enable row level security;

create or replace function public.can_manage_student_medical_information(
  target_student_id uuid
)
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
      and (
        public.current_user_role() in ('director', 'admin')
        or students.parent_id = auth.uid()
        or exists (
          select 1
          from public.student_parents
          where student_parents.student_id = students.id
            and student_parents.parent_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.touch_student_medical_information_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists touch_student_medical_information_updated_at
  on public.student_medical_information;
create trigger touch_student_medical_information_updated_at
  before insert or update on public.student_medical_information
  for each row execute function public.touch_student_medical_information_updated_at();

drop policy if exists "Users can view relevant student medical information"
  on public.student_medical_information;
drop policy if exists "Parents and managers can create student medical information"
  on public.student_medical_information;
drop policy if exists "Parents and managers can update student medical information"
  on public.student_medical_information;
drop policy if exists "Parents and managers can delete student medical information"
  on public.student_medical_information;

create policy "Users can view relevant student medical information"
  on public.student_medical_information
  for select
  using (public.can_view_student(student_id));

create policy "Parents and managers can create student medical information"
  on public.student_medical_information
  for insert
  with check (public.can_manage_student_medical_information(student_id));

create policy "Parents and managers can update student medical information"
  on public.student_medical_information
  for update
  using (public.can_manage_student_medical_information(student_id))
  with check (public.can_manage_student_medical_information(student_id));

create policy "Parents and managers can delete student medical information"
  on public.student_medical_information
  for delete
  using (public.can_manage_student_medical_information(student_id));

grant select, insert, update, delete
  on public.student_medical_information to authenticated;

revoke all on function public.can_manage_student_medical_information(uuid)
  from public;
grant execute on function public.can_manage_student_medical_information(uuid)
  to authenticated;

-- Managers may intentionally leave a student without contacts. Parents still
-- cannot remove their own final link because it provides access to the student.
drop trigger if exists protect_last_student_contact on public.student_contacts;
drop trigger if exists protect_last_student_parent on public.student_parents;

create or replace function public.remove_student_contact(
  target_contact_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_student_id uuid;
  actor_is_manager boolean;
begin
  select student_contacts.student_id
  into target_student_id
  from public.student_contacts
  where student_contacts.id = target_contact_id;

  if target_student_id is null
    or not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage this contact.';
  end if;

  actor_is_manager := coalesce(
    public.current_user_role() in ('director', 'admin'),
    false
  );

  if not actor_is_manager
    and public.student_contact_count(target_student_id) <= 1 then
    raise exception 'A parent must keep at least one contact.';
  end if;

  delete from public.student_contacts where id = target_contact_id;
end;
$$;

create or replace function public.remove_student_parent_contact(
  target_student_id uuid,
  target_parent_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_primary_parent_id uuid;
  replacement_parent_id uuid;
  actor_is_manager boolean;
begin
  if not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage contacts for this student.';
  end if;

  perform 1
  from public.students
  where students.id = target_student_id
  for update;

  if not found then
    raise exception 'Student was not found.';
  end if;

  select students.parent_id
  into current_primary_parent_id
  from public.students
  where students.id = target_student_id;

  if not exists (
    select 1
    from public.student_parents
    where student_parents.student_id = target_student_id
      and student_parents.parent_id = target_parent_id
  ) and current_primary_parent_id is distinct from target_parent_id then
    raise exception 'Parent contact was not found.';
  end if;

  actor_is_manager := coalesce(
    public.current_user_role() in ('director', 'admin'),
    false
  );

  if not actor_is_manager then
    if current_primary_parent_id = target_parent_id then
      raise exception 'A parent cannot remove their own primary contact.';
    end if;

    if public.student_contact_count(target_student_id) <= 1 then
      raise exception 'A parent must keep at least one contact.';
    end if;
  end if;

  if actor_is_manager and current_primary_parent_id = target_parent_id then
    select student_parents.parent_id
    into replacement_parent_id
    from public.student_parents
    where student_parents.student_id = target_student_id
      and student_parents.parent_id <> target_parent_id
    order by student_parents.is_primary desc, student_parents.parent_id
    limit 1;

    update public.students
    set parent_id = replacement_parent_id
    where id = target_student_id;

    update public.student_parents
    set is_primary = (parent_id = replacement_parent_id)
    where student_id = target_student_id;
  end if;

  delete from public.student_parents
  where student_id = target_student_id
    and parent_id = target_parent_id;
end;
$$;

revoke all on function public.remove_student_contact(uuid) from public;
revoke all on function public.remove_student_parent_contact(uuid, uuid) from public;
grant execute on function public.remove_student_contact(uuid) to authenticated;
grant execute on function public.remove_student_parent_contact(uuid, uuid)
  to authenticated;
