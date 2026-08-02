-- Adds post-registration contact management for student profiles.
-- Run this in Supabase SQL Editor after pending-parent-registrations.sql.

create or replace function public.can_manage_student_contacts(
  target_student_id uuid
)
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
      and (
        students.parent_id = auth.uid()
        or exists (
          select 1
          from public.profiles
          where profiles.id = auth.uid()
            and profiles.role in ('director', 'admin')
        )
      )
  );
$$;

create or replace function public.student_contact_count(
  target_student_id uuid
)
returns integer
language sql
security definer
set search_path = public
stable
as $$
  select count(*)::integer
  from (
    select student_parents.parent_id::text as contact_key
    from public.student_parents
    where student_parents.student_id = target_student_id

    union

    select students.parent_id::text
    from public.students
    where students.id = target_student_id
      and students.parent_id is not null

    union all

    select 'contact:' || student_contacts.id::text
    from public.student_contacts
    where student_contacts.student_id = target_student_id
  ) contacts;
$$;

create or replace function public.add_student_parent_contact(
  target_student_id uuid,
  target_parent_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can select a parent profile.';
  end if;

  if not exists (
    select 1
    from public.students
    where students.id = target_student_id
  ) then
    raise exception 'Student was not found.';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = target_parent_id
      and profiles.role = 'parent'
      and profiles.is_active = true
  ) then
    raise exception 'An active parent profile was not found.';
  end if;

  insert into public.student_parents (
    student_id,
    parent_id,
    relationship,
    is_primary
  )
  values (
    target_student_id,
    target_parent_id,
    'Secondary contact',
    false
  )
  on conflict (student_id, parent_id) do nothing;
end;
$$;

create or replace function public.add_student_contact(
  target_student_id uuid,
  target_full_name text,
  target_email text,
  target_phone_number text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_contact_id uuid;
begin
  if not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage contacts for this student.';
  end if;

  if nullif(trim(coalesce(target_email, '')), '') is null
    and nullif(trim(coalesce(target_phone_number, '')), '') is null then
    raise exception 'Enter a contact email or phone.';
  end if;

  insert into public.student_contacts (
    student_id,
    full_name,
    email,
    phone_number,
    relationship,
    created_by
  )
  values (
    target_student_id,
    nullif(trim(coalesce(target_full_name, '')), ''),
    nullif(lower(trim(coalesce(target_email, ''))), ''),
    nullif(trim(coalesce(target_phone_number, '')), ''),
    'Secondary contact',
    auth.uid()
  )
  returning id into new_contact_id;

  return new_contact_id;
end;
$$;

create or replace function public.update_student_contact(
  target_contact_id uuid,
  target_full_name text,
  target_email text,
  target_phone_number text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_student_id uuid;
begin
  select student_contacts.student_id
  into target_student_id
  from public.student_contacts
  where student_contacts.id = target_contact_id;

  if target_student_id is null
    or not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage this contact.';
  end if;

  if nullif(trim(coalesce(target_email, '')), '') is null
    and nullif(trim(coalesce(target_phone_number, '')), '') is null then
    raise exception 'Enter a contact email or phone.';
  end if;

  update public.student_contacts
  set
    full_name = nullif(trim(coalesce(target_full_name, '')), ''),
    email = nullif(lower(trim(coalesce(target_email, ''))), ''),
    phone_number = nullif(trim(coalesce(target_phone_number, '')), '')
  where id = target_contact_id;
end;
$$;

create or replace function public.remove_student_contact(
  target_contact_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_student_id uuid;
begin
  select student_contacts.student_id
  into target_student_id
  from public.student_contacts
  where student_contacts.id = target_contact_id;

  if target_student_id is null
    or not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage this contact.';
  end if;

  perform 1
  from public.students
  where students.id = target_student_id
  for update;

  if public.student_contact_count(target_student_id) <= 1 then
    raise exception 'Every student must have at least one contact.';
  end if;

  delete from public.student_contacts
  where id = target_contact_id;
end;
$$;

create or replace function public.remove_student_parent_contact(
  target_student_id uuid,
  target_parent_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_primary_parent_id uuid;
  replacement_parent_id uuid;
begin
  if not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage contacts for this student.';
  end if;

  select students.parent_id
  into current_primary_parent_id
  from public.students
  where students.id = target_student_id
  for update;

  if current_primary_parent_id is null then
    raise exception 'Student was not found.';
  end if;

  if not exists (
    select 1
    from public.student_parents
    where student_parents.student_id = target_student_id
      and student_parents.parent_id = target_parent_id
  ) and current_primary_parent_id <> target_parent_id then
    raise exception 'Parent contact was not found.';
  end if;

  if public.student_contact_count(target_student_id) <= 1 then
    raise exception 'Every student must have at least one contact.';
  end if;

  if current_primary_parent_id = target_parent_id then
    if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
      raise exception 'A parent cannot remove their own primary contact.';
    end if;

    select student_parents.parent_id
    into replacement_parent_id
    from public.student_parents
    where student_parents.student_id = target_student_id
      and student_parents.parent_id <> target_parent_id
    order by student_parents.created_at nulls last
    limit 1;

    if replacement_parent_id is null then
      raise exception 'Add another linked parent before removing the primary contact.';
    end if;

    update public.students
    set parent_id = replacement_parent_id
    where id = target_student_id;

    update public.student_parents
    set is_primary = (parent_id = replacement_parent_id)
    where student_id = target_student_id;
  end if;

  delete from public.student_parents
  where student_id = target_student_id
    and parent_id = target_parent_id;
end;
$$;

create or replace function public.protect_last_student_contact()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.students
    where students.id = old.student_id
  ) then
    return old;
  end if;

  if public.student_contact_count(old.student_id) <= 1 then
    raise exception 'Every student must have at least one contact.';
  end if;

  return old;
end;
$$;

create or replace function public.protect_last_student_parent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.students
    where students.id = old.student_id
  ) then
    return old;
  end if;

  if exists (
    select 1
    from public.students
    where students.id = old.student_id
      and students.parent_id = old.parent_id
  ) then
    raise exception 'Replace the primary parent before removing this contact.';
  end if;

  if public.student_contact_count(old.student_id) <= 1 then
    raise exception 'Every student must have at least one contact.';
  end if;

  return old;
end;
$$;

drop trigger if exists protect_last_student_contact on public.student_contacts;
create trigger protect_last_student_contact
  before delete on public.student_contacts
  for each row execute function public.protect_last_student_contact();

drop trigger if exists protect_last_student_parent on public.student_parents;
create trigger protect_last_student_parent
  before delete on public.student_parents
  for each row execute function public.protect_last_student_parent();

revoke all on function public.can_manage_student_contacts(uuid) from public;
revoke all on function public.student_contact_count(uuid) from public;
revoke all on function public.add_student_parent_contact(uuid, uuid) from public;
revoke all on function public.add_student_contact(uuid, text, text, text) from public;
revoke all on function public.update_student_contact(uuid, text, text, text) from public;
revoke all on function public.remove_student_contact(uuid) from public;
revoke all on function public.remove_student_parent_contact(uuid, uuid) from public;

grant execute on function public.add_student_parent_contact(uuid, uuid) to authenticated;
grant execute on function public.add_student_contact(uuid, text, text, text) to authenticated;
grant execute on function public.update_student_contact(uuid, text, text, text) to authenticated;
grant execute on function public.remove_student_contact(uuid) to authenticated;
grant execute on function public.remove_student_parent_contact(uuid, uuid) to authenticated;
