-- Adds multi-role and selected-student targeting to announcements.
-- Existing parent/teacher announcements are migrated without losing visibility.

create table if not exists public.announcement_roles (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  role user_role not null,
  primary key (announcement_id, role)
);

create table if not exists public.announcement_students (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  primary key (announcement_id, student_id)
);

create index if not exists announcement_students_student_id_idx
  on public.announcement_students(student_id);

insert into public.announcement_roles (announcement_id, role)
select id, 'parent'::user_role
from public.announcements
where target_audience::text = 'parents'
on conflict do nothing;

insert into public.announcement_roles (announcement_id, role)
select id, 'teacher'::user_role
from public.announcements
where target_audience::text = 'teachers'
on conflict do nothing;

drop policy if exists "Users can view relevant announcements"
  on public.announcements;

alter table public.announcements
  alter column target_audience type text using target_audience::text;

update public.announcements
set target_audience = 'specific_roles'
where target_audience in ('parents', 'teachers');

alter table public.announcements
  drop constraint if exists announcements_target_audience_check;
alter table public.announcements
  add constraint announcements_target_audience_check check (
    target_audience in ('all', 'specific_roles', 'specific_class', 'specific_students')
  );

create or replace function public.can_view_announcement(target_announcement_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.announcements
    where announcements.id = target_announcement_id
      and (
        public.current_user_role() in ('director', 'admin')
        or announcements.author_id = auth.uid()
        or (
          announcements.is_published = true
          and (
            announcements.target_audience = 'all'
            or (
              announcements.target_audience = 'specific_roles'
              and exists (
                select 1
                from public.announcement_roles
                where announcement_roles.announcement_id = announcements.id
                  and announcement_roles.role = public.current_user_role()
              )
            )
            or (
              announcements.target_audience = 'specific_class'
              and public.current_user_role() = 'student'
              and exists (
                select 1
                from public.students
                where students.class_id = announcements.target_class_id
                  and students.profile_id = auth.uid()
              )
            )
            or (
              announcements.target_audience = 'specific_class'
              and public.current_user_role() = 'teacher'
              and exists (
                select 1
                from public.classes
                where classes.id = announcements.target_class_id
                  and classes.teacher_id = auth.uid()
              )
            )
            or (
              announcements.target_audience = 'specific_class'
              and public.current_user_role() = 'parent'
              and exists (
                select 1
                from public.students
                join public.student_parents
                  on student_parents.student_id = students.id
                where student_parents.parent_id = auth.uid()
                  and students.class_id = announcements.target_class_id
              )
            )
            or (
              announcements.target_audience = 'specific_students'
              and public.current_user_role() = 'student'
              and exists (
                select 1
                from public.announcement_students
                join public.students
                  on students.id = announcement_students.student_id
                where announcement_students.announcement_id = announcements.id
                  and students.profile_id = auth.uid()
              )
            )
            or (
              announcements.target_audience = 'specific_students'
              and public.current_user_role() = 'parent'
              and exists (
                select 1
                from public.announcement_students
                join public.student_parents
                  on student_parents.student_id = announcement_students.student_id
                where announcement_students.announcement_id = announcements.id
                  and student_parents.parent_id = auth.uid()
              )
            )
          )
        )
      )
  );
$$;

create or replace function public.can_manage_announcement(target_announcement_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.announcements
    where announcements.id = target_announcement_id
      and (
        public.current_user_role() in ('director', 'admin')
        or (
          announcements.author_id = auth.uid()
          and public.current_user_role() = 'teacher'
        )
      )
  );
$$;

create policy "Users can view relevant announcements"
  on public.announcements
  for select
  using (public.can_view_announcement(id));

alter table public.announcement_roles enable row level security;
alter table public.announcement_students enable row level security;

drop policy if exists "Users can view announcement role targets"
  on public.announcement_roles;
drop policy if exists "Staff can manage announcement role targets"
  on public.announcement_roles;
drop policy if exists "Users can view announcement student targets"
  on public.announcement_students;
drop policy if exists "Staff can manage announcement student targets"
  on public.announcement_students;

create policy "Users can view announcement role targets"
  on public.announcement_roles
  for select
  using (public.can_view_announcement(announcement_id));

create policy "Staff can manage announcement role targets"
  on public.announcement_roles
  for all
  using (public.can_manage_announcement(announcement_id))
  with check (public.can_manage_announcement(announcement_id));

create policy "Users can view announcement student targets"
  on public.announcement_students
  for select
  using (public.can_view_announcement(announcement_id));

create policy "Staff can manage announcement student targets"
  on public.announcement_students
  for all
  using (public.can_manage_announcement(announcement_id))
  with check (public.can_manage_announcement(announcement_id));

create or replace function public.save_announcement(
  target_announcement_id uuid,
  announcement_title text,
  announcement_content text,
  announcement_audience text,
  target_class uuid,
  target_roles user_role[],
  target_students uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := auth.uid();
  actor_role user_role := public.current_user_role();
  saved_id uuid;
  normalized_audience text := announcement_audience;
  normalized_roles user_role[];
  normalized_students uuid[];
begin
  if actor_id is null
    or actor_role is null
    or actor_role not in ('director', 'admin', 'teacher') then
    raise exception 'Only staff can save announcements.';
  end if;

  if length(trim(coalesce(announcement_title, ''))) < 2
    or length(trim(coalesce(announcement_content, ''))) < 2 then
    raise exception 'A title and message are required.';
  end if;

  select coalesce(array_agg(distinct selected.role), '{}'::user_role[])
  into normalized_roles
  from unnest(coalesce(target_roles, '{}'::user_role[])) as selected(role);

  select coalesce(array_agg(distinct selected.student_id), '{}'::uuid[])
  into normalized_students
  from unnest(coalesce(target_students, '{}'::uuid[])) as selected(student_id);

  if normalized_audience = 'specific_roles'
    and cardinality(normalized_roles) = 5 then
    normalized_audience := 'all';
    normalized_roles := '{}'::user_role[];
  end if;

  if normalized_audience not in (
    'all', 'specific_roles', 'specific_class', 'specific_students'
  ) then
    raise exception 'Invalid announcement audience.';
  elsif normalized_audience = 'specific_roles'
    and cardinality(normalized_roles) = 0 then
    raise exception 'Select at least one role.';
  elsif normalized_audience = 'specific_class'
    and not exists (select 1 from public.classes where id = target_class) then
    raise exception 'Select a valid class.';
  elsif normalized_audience = 'specific_students'
    and cardinality(normalized_students) = 0 then
    raise exception 'Select at least one student.';
  elsif normalized_audience = 'specific_students'
    and (
      select count(*)
      from public.students
      where id = any(normalized_students)
    ) <> cardinality(normalized_students) then
    raise exception 'One or more selected students do not exist.';
  end if;

  if target_announcement_id is null then
    insert into public.announcements (
      title,
      content,
      author_id,
      target_audience,
      target_class_id,
      is_published,
      published_at
    )
    values (
      trim(announcement_title),
      trim(announcement_content),
      actor_id,
      normalized_audience,
      case when normalized_audience = 'specific_class' then target_class else null end,
      true,
      now()
    )
    returning id into saved_id;
  else
    if not public.can_manage_announcement(target_announcement_id) then
      raise exception 'You cannot modify this announcement.';
    end if;

    update public.announcements
    set title = trim(announcement_title),
        content = trim(announcement_content),
        target_audience = normalized_audience,
        target_class_id = case
          when normalized_audience = 'specific_class' then target_class
          else null
        end,
        is_published = true,
        updated_at = now()
    where id = target_announcement_id
    returning id into saved_id;
  end if;

  delete from public.announcement_roles
  where announcement_id = saved_id;
  delete from public.announcement_students
  where announcement_id = saved_id;

  if normalized_audience = 'specific_roles' then
    insert into public.announcement_roles (announcement_id, role)
    select saved_id, selected.role
    from unnest(normalized_roles) as selected(role);
  elsif normalized_audience = 'specific_students' then
    insert into public.announcement_students (announcement_id, student_id)
    select saved_id, selected.student_id
    from unnest(normalized_students) as selected(student_id);
  end if;

  return saved_id;
end;
$$;

create or replace function public.mark_announcement_seen(
  target_announcement_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to mark an announcement as seen.';
  end if;

  if not public.can_view_announcement(target_announcement_id)
    or not exists (
      select 1
      from public.announcements
      where id = target_announcement_id
        and is_published = true
    ) then
    raise exception 'This announcement is not available to the current user.';
  end if;

  insert into public.announcement_reads (announcement_id, user_id)
  values (target_announcement_id, auth.uid())
  on conflict (announcement_id, user_id) do nothing;
end;
$$;

revoke all on public.announcement_roles from anon;
revoke all on public.announcement_students from anon;
grant select on public.announcement_roles to authenticated;
grant select on public.announcement_students to authenticated;

revoke all on function public.can_view_announcement(uuid) from public;
revoke all on function public.can_manage_announcement(uuid) from public;
revoke all on function public.save_announcement(
  uuid, text, text, text, uuid, user_role[], uuid[]
) from public;
grant execute on function public.can_view_announcement(uuid) to authenticated;
grant execute on function public.can_manage_announcement(uuid) to authenticated;
grant execute on function public.save_announcement(
  uuid, text, text, text, uuid, user_role[], uuid[]
) to authenticated;
grant execute on function public.mark_announcement_seen(uuid) to authenticated;
