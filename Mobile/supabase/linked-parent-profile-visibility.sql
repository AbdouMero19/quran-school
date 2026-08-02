-- Lets teachers and parents see parent accounts linked to students they can view.
-- It does not expose unrelated profiles or add access to the Users screen.

create or replace function public.can_view_linked_parent_profile(
  target_profile_id uuid
)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles target_profile
    where target_profile.id = target_profile_id
      and target_profile.role = 'parent'
      and (
        exists (
          select 1
          from public.student_parents target_link
          join public.students
            on students.id = target_link.student_id
          join public.classes
            on classes.id = students.class_id
          where target_link.parent_id = target_profile_id
            and classes.teacher_id = auth.uid()
        )
        or exists (
          select 1
          from public.student_parents target_link
          join public.student_parents viewer_link
            on viewer_link.student_id = target_link.student_id
          where target_link.parent_id = target_profile_id
            and viewer_link.parent_id = auth.uid()
        )
      )
  );
$$;

revoke all on function public.can_view_linked_parent_profile(uuid) from public;
grant execute on function public.can_view_linked_parent_profile(uuid) to authenticated;

drop policy if exists "Teachers and parents can view linked parent profiles"
  on public.profiles;

create policy "Teachers and parents can view linked parent profiles"
  on public.profiles
  for select
  using (public.can_view_linked_parent_profile(id));
