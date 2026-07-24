-- Enables record editing/deletion plus safe self-profile updates for the mobile app.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.
-- Auth users are deleted through Web/app/api/users/route.ts, not through profiles RLS.

create or replace function public.current_user_role()
returns user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.update_my_profile(
  new_full_name text,
  new_phone_number text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required.';
  end if;

  if length(trim(coalesce(new_full_name, ''))) < 2 then
    raise exception 'Full name must contain at least two characters.';
  end if;

  update public.profiles
  set
    full_name = trim(new_full_name),
    phone_number = nullif(trim(coalesce(new_phone_number, '')), '')
  where id = auth.uid();
end;
$$;

create or replace function public.update_managed_profile(
  target_user_id uuid,
  target_full_name text,
  target_phone_number text,
  target_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can modify users.';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'Use My Profile to modify your own information.';
  end if;

  if length(trim(coalesce(target_full_name, ''))) < 2 then
    raise exception 'Full name must contain at least two characters.';
  end if;

  update public.profiles
  set
    full_name = trim(target_full_name),
    phone_number = nullif(trim(coalesce(target_phone_number, '')), ''),
    is_active = target_is_active
  where id = target_user_id;

  if not found then
    raise exception 'User profile was not found.';
  end if;
end;
$$;

revoke all on function public.update_my_profile(text, text) from public;
revoke all on function public.update_managed_profile(uuid, text, text, boolean) from public;
grant execute on function public.update_my_profile(text, text) to authenticated;
grant execute on function public.update_managed_profile(uuid, text, text, boolean) to authenticated;

drop policy if exists "Primary parents can update their children" on public.students;
create policy "Primary parents can update their children"
  on public.students
  for update
  using (parent_id = auth.uid())
  with check (parent_id = auth.uid());

drop policy if exists "Primary parents can delete their children" on public.students;
create policy "Primary parents can delete their children"
  on public.students
  for delete
  using (parent_id = auth.uid());

drop policy if exists "Directors and admins can update classes" on public.classes;
create policy "Directors and admins can update classes"
  on public.classes
  for update
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can update grades" on public.grades;
create policy "Directors and admins can update grades"
  on public.grades
  for update
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can update announcements" on public.announcements;
create policy "Directors and admins can update announcements"
  on public.announcements
  for update
  using (public.current_user_role() in ('director', 'admin'))
  with check (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete students" on public.students;
create policy "Directors and admins can delete students"
  on public.students
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete classes" on public.classes;
create policy "Directors and admins can delete classes"
  on public.classes
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete grades" on public.grades;
create policy "Directors and admins can delete grades"
  on public.grades
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete announcements" on public.announcements;
create policy "Directors and admins can delete announcements"
  on public.announcements
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete class schedules" on public.class_schedules;
create policy "Directors and admins can delete class schedules"
  on public.class_schedules
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete student absences" on public.student_absences;
create policy "Directors and admins can delete student absences"
  on public.student_absences
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete student contacts" on public.student_contacts;
create policy "Directors and admins can delete student contacts"
  on public.student_contacts
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete modules" on public.modules;
create policy "Directors and admins can delete modules"
  on public.modules
  for delete
  using (public.current_user_role() in ('director', 'admin'));

drop policy if exists "Directors and admins can delete academic years" on public.academic_years;
create policy "Directors and admins can delete academic years"
  on public.academic_years
  for delete
  using (public.current_user_role() in ('director', 'admin'));

grant delete on table
  public.students,
  public.classes,
  public.grades,
  public.announcements,
  public.class_schedules,
  public.student_absences,
  public.student_contacts,
  public.modules,
  public.academic_years
to authenticated;

grant update on table
  public.students,
  public.classes,
  public.grades,
  public.announcements
to authenticated;
