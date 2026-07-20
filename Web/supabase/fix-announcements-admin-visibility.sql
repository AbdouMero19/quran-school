-- Allows directors and admins to see every announcement in the web dashboard.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create or replace function public.current_user_role()
returns user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

drop policy if exists "Users can view visible announcements" on public.announcements;
drop policy if exists "Users can view published announcements" on public.announcements;
drop policy if exists "Users can view relevant announcements" on public.announcements;
drop policy if exists "Directors and admins can view all announcements" on public.announcements;

create policy "Users can view relevant announcements"
  on public.announcements
  for select
  using (
    public.current_user_role() in ('director', 'admin')
    or (
      is_published = true
      and (
        target_audience = 'all'
        or (target_audience = 'parents' and public.current_user_role() = 'parent')
        or (target_audience = 'teachers' and public.current_user_role() = 'teacher')
        or (
          target_audience = 'specific_class'
          and target_class_id in (
          select students.class_id
          from public.students
          join public.student_parents
            on student_parents.student_id = students.id
          where student_parents.parent_id = auth.uid()
          )
        )
        or (
          target_audience = 'specific_class'
          and target_class_id in (
          select classes.id
          from public.classes
          where classes.teacher_id = auth.uid()
          )
        )
      )
    )
  );
