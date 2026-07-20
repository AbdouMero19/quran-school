-- Creates absence-only attendance tracking for the mobile student detail screen.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create table if not exists public.student_absences (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  absence_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_absences_one_per_class_day unique (student_id, class_id, absence_date)
);

alter table public.student_absences enable row level security;

create or replace function public.current_user_role()
returns user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_student_absences_updated_at on public.student_absences;
create trigger touch_student_absences_updated_at
  before update on public.student_absences
  for each row execute function public.touch_updated_at();

drop policy if exists "Users can view relevant student absences" on public.student_absences;
drop policy if exists "Teachers can record assigned student absences" on public.student_absences;
drop policy if exists "Teachers can correct assigned student absences" on public.student_absences;
drop policy if exists "Directors and admins can manage student absences" on public.student_absences;

create policy "Users can view relevant student absences"
  on public.student_absences
  for select
  using (
    public.current_user_role() in ('director', 'admin')
    or teacher_id = auth.uid()
    or exists (
      select 1
      from public.classes
      where classes.id = student_absences.class_id
        and classes.teacher_id = auth.uid()
    )
    or exists (
      select 1
      from public.student_parents
      where student_parents.student_id = student_absences.student_id
        and student_parents.parent_id = auth.uid()
    )
  );

create policy "Teachers can record assigned student absences"
  on public.student_absences
  for insert
  with check (
    teacher_id = auth.uid()
    and exists (
      select 1
      from public.classes
      where classes.id = student_absences.class_id
        and classes.teacher_id = auth.uid()
    )
    and exists (
      select 1
      from public.students
      where students.id = student_absences.student_id
        and students.class_id = student_absences.class_id
    )
  );

create policy "Teachers can correct assigned student absences"
  on public.student_absences
  for update
  using (
    teacher_id = auth.uid()
    and exists (
      select 1
      from public.classes
      where classes.id = student_absences.class_id
        and classes.teacher_id = auth.uid()
    )
  )
  with check (
    teacher_id = auth.uid()
    and exists (
      select 1
      from public.classes
      where classes.id = student_absences.class_id
        and classes.teacher_id = auth.uid()
    )
    and exists (
      select 1
      from public.students
      where students.id = student_absences.student_id
        and students.class_id = student_absences.class_id
    )
  );

create policy "Directors and admins can manage student absences"
  on public.student_absences
  for all
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));
