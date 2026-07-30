-- Allows staff to change a student's status without granting broad update access.
-- Pending registrations must still use the director/admin approval workflow.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create or replace function public.update_student_status(
  target_student_id uuid,
  target_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  current_status text;
  assigned_teacher_id uuid;
begin
  actor_role := public.current_user_role();

  if target_status not in ('active', 'inactive', 'graduated', 'withdrawn') then
    raise exception 'Invalid student status.';
  end if;

  select
    students.status::text,
    classes.teacher_id
  into current_status, assigned_teacher_id
  from public.students
  left join public.classes on classes.id = students.class_id
  where students.id = target_student_id
  for update of students;

  if not found then
    raise exception 'Student was not found.';
  end if;

  if current_status = 'pending' then
    raise exception 'Pending registrations must be approved by a director or admin.';
  end if;

  if not coalesce(
    actor_role in ('director', 'admin')
      or (actor_role = 'teacher' and assigned_teacher_id = auth.uid()),
    false
  ) then
    raise exception 'You cannot change this student status.';
  end if;

  update public.students
  set status = target_status::public.student_status
  where id = target_student_id;
end;
$$;

revoke all on function public.update_student_status(uuid, text) from public;
grant execute on function public.update_student_status(uuid, text) to authenticated;
