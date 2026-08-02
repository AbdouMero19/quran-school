-- Adds Father/Mother/Other relationships to parent and contact links.
-- Run this in Supabase SQL Editor after manage-student-contacts.sql.

update public.student_parents
set relationship = case lower(trim(coalesce(relationship, '')))
  when 'father' then 'father'
  when 'mother' then 'mother'
  when 'other' then 'other'
  else 'other'
end;

alter table public.student_parents
  alter column relationship set default 'other',
  alter column relationship set not null;

alter table public.student_parents
  drop constraint if exists student_parents_relationship_check;

alter table public.student_parents
  add constraint student_parents_relationship_check
  check (relationship in ('father', 'mother', 'other'));

update public.student_contacts
set relationship = case lower(trim(coalesce(relationship, '')))
  when 'father' then 'father'
  when 'mother' then 'mother'
  when 'other' then 'other'
  else 'other'
end;

alter table public.student_contacts
  alter column relationship set default 'other',
  alter column relationship set not null;

alter table public.student_contacts
  drop constraint if exists student_contacts_relationship_check;

alter table public.student_contacts
  add constraint student_contacts_relationship_check
  check (relationship in ('father', 'mother', 'other'));

drop function if exists public.link_secondary_parent_by_identifier(uuid, text);
drop function if exists public.link_secondary_parent_by_identifier(uuid, text, text);

create function public.link_secondary_parent_by_identifier(
  target_student_id uuid,
  target_identifier text,
  target_relationship text
)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  secondary_parent_id uuid;
  normalized_identifier text;
  normalized_relationship text;
begin
  if not (
    public.is_primary_parent_of_student(target_student_id)
    or coalesce(public.current_user_role() in ('director', 'admin'), false)
  ) then
    raise exception 'You can only add contacts for your own student.';
  end if;

  normalized_identifier := lower(trim(target_identifier));
  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
  end if;

  select profiles.id into secondary_parent_id
  from public.profiles
  join auth.users on users.id = profiles.id
  where profiles.role = 'parent'
    and profiles.is_active = true
    and (
      lower(coalesce(users.email, '')) = normalized_identifier
      or (
        position('@' in target_identifier) = 0
        and nullif(
          regexp_replace(coalesce(profiles.phone_number, ''), '[^0-9+]', '', 'g'),
          ''
        ) is not null
        and nullif(
          regexp_replace(trim(target_identifier), '[^0-9+]', '', 'g'),
          ''
        ) is not null
        and regexp_replace(coalesce(profiles.phone_number, ''), '[^0-9+]', '', 'g')
          = regexp_replace(trim(target_identifier), '[^0-9+]', '', 'g')
      )
    )
  limit 1;

  if secondary_parent_id is null then
    return false;
  end if;

  if secondary_parent_id = (
    select students.parent_id
    from public.students
    where students.id = target_student_id
  ) then
    return true;
  end if;

  insert into public.student_parents (
    student_id,
    parent_id,
    relationship,
    is_primary
  )
  values (
    target_student_id,
    secondary_parent_id,
    normalized_relationship,
    false
  )
  on conflict (student_id, parent_id) do update
  set relationship = excluded.relationship;

  return true;
end;
$$;

drop function if exists public.add_student_parent_contact(uuid, uuid);
drop function if exists public.add_student_parent_contact(uuid, uuid, text);

create function public.add_student_parent_contact(
  target_student_id uuid,
  target_parent_id uuid,
  target_relationship text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_relationship text;
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can select a parent profile.';
  end if;

  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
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
    normalized_relationship,
    false
  )
  on conflict (student_id, parent_id) do update
  set relationship = excluded.relationship;
end;
$$;

drop function if exists public.add_student_contact(uuid, text, text, text);
drop function if exists public.add_student_contact(uuid, text, text, text, text);

create function public.add_student_contact(
  target_student_id uuid,
  target_full_name text,
  target_email text,
  target_phone_number text,
  target_relationship text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_contact_id uuid;
  normalized_relationship text;
begin
  if not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage contacts for this student.';
  end if;

  if nullif(trim(coalesce(target_email, '')), '') is null
    and nullif(trim(coalesce(target_phone_number, '')), '') is null then
    raise exception 'Enter a contact email or phone.';
  end if;

  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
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
    normalized_relationship,
    auth.uid()
  )
  returning id into new_contact_id;

  return new_contact_id;
end;
$$;

drop function if exists public.update_student_contact(uuid, text, text, text);
drop function if exists public.update_student_contact(uuid, text, text, text, text);

create function public.update_student_contact(
  target_contact_id uuid,
  target_full_name text,
  target_email text,
  target_phone_number text,
  target_relationship text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_student_id uuid;
  normalized_relationship text;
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

  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
  end if;

  update public.student_contacts
  set
    full_name = nullif(trim(coalesce(target_full_name, '')), ''),
    email = nullif(lower(trim(coalesce(target_email, ''))), ''),
    phone_number = nullif(trim(coalesce(target_phone_number, '')), ''),
    relationship = normalized_relationship
  where id = target_contact_id;
end;
$$;

create or replace function public.update_student_parent_relationship(
  target_student_id uuid,
  target_parent_id uuid,
  target_relationship text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_relationship text;
begin
  if not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage contacts for this student.';
  end if;

  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
  end if;

  if not exists (
    select 1
    from public.students
    where students.id = target_student_id
      and students.parent_id = target_parent_id
  ) and not exists (
    select 1
    from public.student_parents
    where student_parents.student_id = target_student_id
      and student_parents.parent_id = target_parent_id
  ) then
    raise exception 'Parent contact was not found.';
  end if;

  insert into public.student_parents (
    student_id,
    parent_id,
    relationship,
    is_primary
  )
  select
    target_student_id,
    target_parent_id,
    normalized_relationship,
    students.parent_id = target_parent_id
  from public.students
  where students.id = target_student_id
  on conflict (student_id, parent_id) do update
  set relationship = excluded.relationship;
end;
$$;

revoke all on function public.link_secondary_parent_by_identifier(uuid, text, text) from public;
revoke all on function public.add_student_parent_contact(uuid, uuid, text) from public;
revoke all on function public.add_student_contact(uuid, text, text, text, text) from public;
revoke all on function public.update_student_contact(uuid, text, text, text, text) from public;
revoke all on function public.update_student_parent_relationship(uuid, uuid, text) from public;

grant execute on function public.link_secondary_parent_by_identifier(uuid, text, text) to authenticated;
grant execute on function public.add_student_parent_contact(uuid, uuid, text) to authenticated;
grant execute on function public.add_student_contact(uuid, text, text, text, text) to authenticated;
grant execute on function public.update_student_contact(uuid, text, text, text, text) to authenticated;
grant execute on function public.update_student_parent_relationship(uuid, uuid, text) to authenticated;
