-- Removes the retired selected-student announcement audience.
-- Safe to run after public.announcement_students has already been dropped.

update public.announcements
set target_audience = 'all',
    target_class_id = null
where target_audience = 'specific_students';

alter table public.announcements
  drop constraint if exists announcements_target_audience_check;
alter table public.announcements
  add constraint announcements_target_audience_check check (
    target_audience in ('all', 'specific_roles', 'specific_class')
  );

create or replace function public.can_view_announcement(
  target_announcement_id uuid
)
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
          )
        )
      )
  );
$$;

drop function if exists public.save_announcement(
  uuid, text, text, text, uuid, user_role[], uuid[]
);

create or replace function public.save_announcement(
  target_announcement_id uuid,
  announcement_title text,
  announcement_content text,
  announcement_audience text,
  target_class uuid,
  target_roles user_role[]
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

  if normalized_audience = 'specific_roles'
    and cardinality(normalized_roles) = 5 then
    normalized_audience := 'all';
    normalized_roles := '{}'::user_role[];
  end if;

  if normalized_audience not in ('all', 'specific_roles', 'specific_class') then
    raise exception 'Invalid announcement audience.';
  elsif normalized_audience = 'specific_roles'
    and cardinality(normalized_roles) = 0 then
    raise exception 'Select at least one role.';
  elsif normalized_audience = 'specific_class'
    and not exists (select 1 from public.classes where id = target_class) then
    raise exception 'Select a valid class.';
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

  if normalized_audience = 'specific_roles' then
    insert into public.announcement_roles (announcement_id, role)
    select saved_id, selected.role
    from unnest(normalized_roles) as selected(role);
  end if;

  return saved_id;
end;
$$;

revoke all on function public.can_view_announcement(uuid) from public;
revoke all on function public.save_announcement(
  uuid, text, text, text, uuid, user_role[]
) from public;
grant execute on function public.can_view_announcement(uuid) to authenticated;
grant execute on function public.save_announcement(
  uuid, text, text, text, uuid, user_role[]
) to authenticated;

notify pgrst, 'reload schema';
