-- Replaces the fixed grade_type enum with editable bilingual grading types.

begin;

create table if not exists public.grading_types (
  id text primary key default gen_random_uuid()::text,
  name_en text not null,
  name_ar text,
  is_active boolean not null default true,
  display_order integer not null default 100,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint grading_types_name_en_not_blank check (length(trim(name_en)) > 0)
);

create unique index if not exists grading_types_name_en_unique
  on public.grading_types (lower(trim(name_en)));

insert into public.grading_types (
  id,
  name_en,
  name_ar,
  display_order
)
values
  ('participation', 'Participation', 'المشاركة', 10),
  ('attendance', 'Attendance', 'الحضور', 20),
  ('memorization', 'Memorization', 'الحفظ', 30),
  ('discipline', 'Discipline', 'الانضباط', 40),
  ('exam', 'Exam', 'الاختبار', 50)
on conflict (id) do nothing;

alter table public.grades
  alter column grade_type type text
  using grade_type::text;

drop type if exists public.grade_type;

alter table public.grades
  drop constraint if exists grades_grade_type_fkey;

alter table public.grades
  add constraint grades_grade_type_fkey
  foreign key (grade_type)
  references public.grading_types(id)
  on update cascade
  on delete restrict;

alter table public.grading_types enable row level security;

drop trigger if exists touch_grading_types_updated_at on public.grading_types;
create trigger touch_grading_types_updated_at
  before update on public.grading_types
  for each row execute function public.touch_updated_at();

drop policy if exists "Authenticated users can view grading types"
  on public.grading_types;
drop policy if exists "Staff can create grading types"
  on public.grading_types;
drop policy if exists "Staff can update grading types"
  on public.grading_types;
drop policy if exists "Directors and admins can delete grading types"
  on public.grading_types;

create policy "Authenticated users can view grading types"
  on public.grading_types
  for select
  using (auth.uid() is not null);

create policy "Staff can create grading types"
  on public.grading_types
  for insert
  with check (public.current_user_role() in ('director', 'admin', 'teacher'));

create policy "Staff can update grading types"
  on public.grading_types
  for update
  using (public.current_user_role() in ('director', 'admin', 'teacher'))
  with check (public.current_user_role() in ('director', 'admin', 'teacher'));

create policy "Directors and admins can delete grading types"
  on public.grading_types
  for delete
  using (public.current_user_role() in ('director', 'admin'));

commit;
