-- Fixes: "infinite recursion detected in policy for relation students".
-- Run this once in the Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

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
drop policy if exists "Users can view linked students" on public.students;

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

create policy "Users can view linked students"
  on public.students
  for select
  using (public.can_view_student(id));
