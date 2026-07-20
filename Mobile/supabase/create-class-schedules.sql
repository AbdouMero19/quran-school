-- Creates class schedules for the mobile schedule screen.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create table if not exists public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  day_of_week text not null check (
    day_of_week in (
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
      'sunday'
    )
  ),
  start_time time not null,
  end_time time not null,
  location text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_schedules_valid_time check (start_time < end_time)
);

alter table public.class_schedules enable row level security;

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

drop trigger if exists touch_class_schedules_updated_at on public.class_schedules;
create trigger touch_class_schedules_updated_at
  before update on public.class_schedules
  for each row execute function public.touch_updated_at();

drop policy if exists "Users can view relevant class schedules" on public.class_schedules;
drop policy if exists "Directors and admins can manage class schedules" on public.class_schedules;

create policy "Users can view relevant class schedules"
  on public.class_schedules
  for select
  using (
    public.current_user_role() in ('director', 'admin')
    or exists (
      select 1
      from public.classes
      where classes.id = class_schedules.class_id
        and classes.teacher_id = auth.uid()
    )
    or exists (
      select 1
      from public.students
      join public.student_parents
        on student_parents.student_id = students.id
      where student_parents.parent_id = auth.uid()
        and students.class_id = class_schedules.class_id
    )
  );

create policy "Directors and admins can manage class schedules"
  on public.class_schedules
  for all
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));
