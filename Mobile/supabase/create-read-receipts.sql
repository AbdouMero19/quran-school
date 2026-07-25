-- Tracks announcement reads for all users and absence reads for linked parents.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create table if not exists public.announcement_reads (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  first_seen_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

create index if not exists announcement_reads_user_id_idx
  on public.announcement_reads(user_id);

create table if not exists public.absence_reads (
  absence_id uuid not null references public.student_absences(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  first_seen_at timestamptz not null default now(),
  primary key (absence_id, parent_id)
);

create index if not exists absence_reads_parent_id_idx
  on public.absence_reads(parent_id);

alter table public.announcement_reads enable row level security;
alter table public.absence_reads enable row level security;

drop policy if exists "Users can view relevant announcement reads"
  on public.announcement_reads;
drop policy if exists "Users can create their own announcement reads"
  on public.announcement_reads;
drop policy if exists "Users can view relevant absence reads"
  on public.absence_reads;
drop policy if exists "Parents can create their own absence reads"
  on public.absence_reads;

create policy "Users can view relevant announcement reads"
  on public.announcement_reads
  for select
  using (
    user_id = auth.uid()
    or public.current_user_role() in ('director', 'admin')
  );

create policy "Users can create their own announcement reads"
  on public.announcement_reads
  for insert
  with check (user_id = auth.uid());

create policy "Users can view relevant absence reads"
  on public.absence_reads
  for select
  using (
    parent_id = auth.uid()
    or public.current_user_role() in ('director', 'admin')
  );

create policy "Parents can create their own absence reads"
  on public.absence_reads
  for insert
  with check (
    parent_id = auth.uid()
    and public.current_user_role() = 'parent'
  );

create or replace function public.mark_announcement_seen(
  target_announcement_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  viewer_role user_role;
begin
  if viewer_id is null then
    raise exception 'You must be signed in to mark an announcement as seen.';
  end if;

  select role
  into viewer_role
  from public.profiles
  where id = viewer_id
    and is_active is distinct from false;

  if viewer_role is null then
    raise exception 'An active profile is required.';
  end if;

  if not exists (
    select 1
    from public.announcements
    where announcements.id = target_announcement_id
      and announcements.is_published = true
      and (
        viewer_role in ('director', 'admin')
        or announcements.target_audience = 'all'
        or (
          announcements.target_audience = 'parents'
          and viewer_role = 'parent'
        )
        or (
          announcements.target_audience = 'teachers'
          and viewer_role = 'teacher'
        )
        or (
          announcements.target_audience = 'specific_class'
          and viewer_role = 'parent'
          and exists (
            select 1
            from public.students
            join public.student_parents
              on student_parents.student_id = students.id
            where student_parents.parent_id = viewer_id
              and students.class_id = announcements.target_class_id
          )
        )
        or (
          announcements.target_audience = 'specific_class'
          and viewer_role = 'teacher'
          and exists (
            select 1
            from public.classes
            where classes.id = announcements.target_class_id
              and classes.teacher_id = viewer_id
          )
        )
      )
  ) then
    raise exception 'This announcement is not available to the current user.';
  end if;

  insert into public.announcement_reads (announcement_id, user_id)
  values (target_announcement_id, viewer_id)
  on conflict (announcement_id, user_id) do nothing;
end;
$$;

create or replace function public.mark_absence_seen(
  target_absence_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null then
    raise exception 'You must be signed in to mark an absence as seen.';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = viewer_id
      and profiles.role = 'parent'
      and profiles.is_active is distinct from false
  ) then
    raise exception 'Only active parent accounts can mark absences as seen.';
  end if;

  if not exists (
    select 1
    from public.student_absences
    join public.student_parents
      on student_parents.student_id = student_absences.student_id
    where student_absences.id = target_absence_id
      and student_parents.parent_id = viewer_id
  ) then
    raise exception 'This absence does not belong to one of your children.';
  end if;

  insert into public.absence_reads (absence_id, parent_id)
  values (target_absence_id, viewer_id)
  on conflict (absence_id, parent_id) do nothing;
end;
$$;

revoke all on function public.mark_announcement_seen(uuid) from public;
revoke all on function public.mark_absence_seen(uuid) from public;
revoke insert, update, delete on public.announcement_reads from anon, authenticated;
revoke insert, update, delete on public.absence_reads from anon, authenticated;
grant select on public.announcement_reads to authenticated;
grant select on public.absence_reads to authenticated;
grant execute on function public.mark_announcement_seen(uuid) to authenticated;
grant execute on function public.mark_absence_seen(uuid) to authenticated;
