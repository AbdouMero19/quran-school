-- Links a student login account to one student record and grants read-only
-- access to that student's school information.

alter table public.students
  add column if not exists profile_id uuid references public.profiles(id)
    on delete set null;

create unique index if not exists students_profile_id_unique_idx
  on public.students(profile_id)
  where profile_id is not null;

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
        public.current_user_role() in ('director', 'admin')
        or (
          public.current_user_role() = 'student'
          and students.profile_id = auth.uid()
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
          where students.class_id = classes.id
            and students.profile_id = auth.uid()
            and public.current_user_role() = 'student'
        )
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

create or replace function public.can_view_linked_parent_profile(
  target_profile_id uuid
)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.profile_has_role(target_profile_id, 'parent', true)
    and (
      exists (
        select 1
        from public.student_parents target_link
        join public.students on students.id = target_link.student_id
        join public.classes on classes.id = students.class_id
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
      or exists (
        select 1
        from public.student_parents target_link
        join public.students on students.id = target_link.student_id
        where target_link.parent_id = target_profile_id
          and students.profile_id = auth.uid()
          and public.current_user_role() = 'student'
      )
    );
$$;

create or replace function public.can_view_own_class_teacher(
  target_profile_id uuid
)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_user_role() = 'student'
    and exists (
      select 1
      from public.students
      join public.classes on classes.id = students.class_id
      where students.profile_id = auth.uid()
        and classes.teacher_id = target_profile_id
    );
$$;

drop policy if exists "Students can view their class teacher"
  on public.profiles;
create policy "Students can view their class teacher"
  on public.profiles
  for select
  using (public.can_view_own_class_teacher(id));

drop policy if exists "Users can view relevant class schedules"
  on public.class_schedules;
create policy "Users can view relevant class schedules"
  on public.class_schedules
  for select
  using (public.can_view_class(class_id));

drop policy if exists "Users can view relevant student absences"
  on public.student_absences;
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
    or (
      public.current_user_role() = 'student'
      and exists (
        select 1
        from public.students
        where students.id = student_absences.student_id
          and students.profile_id = auth.uid()
      )
    )
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role public.user_role := 'parent';
begin
  if coalesce(new.raw_user_meta_data ->> 'role', '') in
    ('director', 'admin', 'teacher', 'parent', 'student') then
    assigned_role := (new.raw_user_meta_data ->> 'role')::public.user_role;
  end if;

  insert into public.profiles (
    id,
    role,
    full_name,
    phone_number,
    is_active
  )
  values (
    new.id,
    assigned_role,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New User'),
    public.normalize_school_phone(
      coalesce(new.phone, new.raw_user_meta_data ->> 'phone_number')
    ),
    case when assigned_role = 'parent' then false else true end
  );

  return new;
end;
$$;

revoke all on function public.can_view_own_class_teacher(uuid) from public;
grant execute on function public.can_view_own_class_teacher(uuid)
  to authenticated;
