-- Removes older permissive read policies so teachers and parents only receive
-- records related to their assigned classes or linked students.

drop policy if exists "Parents can view own children" on public.students;
drop policy if exists "Teachers can view their class students" on public.students;
drop policy if exists "Users can view linked students" on public.students;
drop policy if exists "Users can view relevant students" on public.students;

create policy "Users can view relevant students"
  on public.students
  for select
  using (public.can_view_student(id));

drop policy if exists "Parents can view children grades" on public.grades;
drop policy if exists "Users can view relevant grades" on public.grades;

create policy "Users can view relevant grades"
  on public.grades
  for select
  using (public.can_view_student(student_id));

create or replace function public.can_view_class(target_class_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.classes
    where classes.id = target_class_id
      and (
        public.current_user_role() in ('director', 'admin')
        or classes.teacher_id = auth.uid()
        or exists (
          select 1
          from public.students
          join public.student_parents
            on student_parents.student_id = students.id
          where students.class_id = classes.id
            and student_parents.parent_id = auth.uid()
        )
      )
  );
$$;

revoke all on function public.can_view_class(uuid) from public;
grant execute on function public.can_view_class(uuid) to authenticated;

drop policy if exists "Everyone can view classes" on public.classes;
drop policy if exists "Users can view relevant classes" on public.classes;

create policy "Users can view relevant classes"
  on public.classes
  for select
  using (public.can_view_class(id));
