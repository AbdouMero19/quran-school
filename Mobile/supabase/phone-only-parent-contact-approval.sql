-- Makes school contacts phone-only and converts selected matching contacts
-- into linked parent accounts when a director or admin approves a parent.

begin;

create or replace function public.normalize_school_phone(value text)
returns text
language sql
immutable
strict
as $$
  select case
    when compact ~ '^\+213[0-9]{9}$' then compact
    when compact ~ '^0[0-9]{9}$' then '+213' || substring(compact from 2)
    when compact ~ '^213[0-9]{9}$' then '+' || compact
    else null
  end
  from (
    select regexp_replace(trim(value), '[[:space:]().-]', '', 'g') as compact
  ) normalized;
$$;

update public.profiles
set phone_number = public.normalize_school_phone(phone_number)
where phone_number is not null;

update public.student_contacts
set phone_number = public.normalize_school_phone(phone_number)
where phone_number is not null;

do $$
begin
  if exists (
    select 1 from public.profiles where phone_number is null
  ) then
    raise exception 'Every profile must have a valid Algerian phone number.';
  end if;

  if exists (
    select 1 from public.student_contacts where phone_number is null
  ) then
    raise exception 'Every contact-only record must have a valid Algerian phone number.';
  end if;
end;
$$;

alter table public.profiles
  alter column phone_number set not null;

create unique index if not exists profiles_phone_number_unique
  on public.profiles (phone_number);

alter table public.student_contacts
  drop constraint if exists student_contacts_has_contact;

alter table public.student_contacts
  drop column if exists email,
  alter column phone_number set not null;

alter table public.student_contacts
  drop constraint if exists student_contacts_phone_number_e164_check;

alter table public.student_contacts
  add constraint student_contacts_phone_number_e164_check
  check (phone_number ~ '^\+213[0-9]{9}$');

drop function if exists public.active_parent_exists_by_identifier(text);

create function public.active_parent_exists_by_phone(
  target_phone_number text
)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.profiles
      where profiles.role = 'parent'
        and profiles.is_active = true
        and profiles.phone_number = public.normalize_school_phone(target_phone_number)
    );
$$;

drop function if exists public.link_secondary_parent_by_identifier(uuid, text);
drop function if exists public.link_secondary_parent_by_identifier(uuid, text, text);

create function public.link_secondary_parent_by_phone(
  target_student_id uuid,
  target_phone_number text,
  target_relationship text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  secondary_parent_id uuid;
  normalized_phone text;
  normalized_relationship text;
begin
  if not (
    public.is_primary_parent_of_student(target_student_id)
    or coalesce(public.current_user_role() in ('director', 'admin'), false)
  ) then
    raise exception 'You can only add contacts for your own student.';
  end if;

  normalized_phone := public.normalize_school_phone(target_phone_number);
  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_phone is null then
    raise exception 'Enter a valid Algerian phone number.';
  end if;

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
  end if;

  select profiles.id
  into secondary_parent_id
  from public.profiles
  where profiles.role = 'parent'
    and profiles.is_active = true
    and profiles.phone_number = normalized_phone
  limit 1;

  if secondary_parent_id is null then
    return false;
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

drop function if exists public.add_student_contact(uuid, text, text, text);
drop function if exists public.add_student_contact(uuid, text, text, text, text);

create function public.add_student_contact(
  target_student_id uuid,
  target_full_name text,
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
  normalized_phone text;
  normalized_relationship text;
begin
  if not public.can_manage_student_contacts(target_student_id) then
    raise exception 'You cannot manage contacts for this student.';
  end if;

  normalized_phone := public.normalize_school_phone(target_phone_number);
  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_phone is null then
    raise exception 'Enter a valid Algerian phone number.';
  end if;

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
  end if;

  insert into public.student_contacts (
    student_id,
    full_name,
    phone_number,
    relationship,
    created_by
  )
  values (
    target_student_id,
    nullif(trim(coalesce(target_full_name, '')), ''),
    normalized_phone,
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
  normalized_phone text;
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

  normalized_phone := public.normalize_school_phone(target_phone_number);
  normalized_relationship := lower(trim(coalesce(target_relationship, 'other')));

  if normalized_phone is null then
    raise exception 'Enter a valid Algerian phone number.';
  end if;

  if normalized_relationship not in ('father', 'mother', 'other') then
    raise exception 'Relationship must be father, mother, or other.';
  end if;

  update public.student_contacts
  set
    full_name = nullif(trim(coalesce(target_full_name, '')), ''),
    phone_number = normalized_phone,
    relationship = normalized_relationship
  where id = target_contact_id;
end;
$$;

drop function if exists public.approve_parent_profile(uuid);
drop function if exists public.approve_parent_profile(uuid, uuid[]);

create function public.approve_parent_profile(
  target_parent_id uuid,
  target_student_ids uuid[] default array[]::uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  parent_phone text;
  selected_student_ids uuid[];
  matched_student_count integer;
  matched_contact record;
  current_primary_parent_id uuid;
  make_primary boolean;
begin
  if not coalesce(public.current_user_role() in ('director', 'admin'), false) then
    raise exception 'Only directors and admins can approve parent accounts.';
  end if;

  select profiles.phone_number
  into parent_phone
  from public.profiles
  where profiles.id = target_parent_id
    and profiles.role = 'parent'
    and profiles.is_active = false
  for update;

  if parent_phone is null then
    raise exception 'Pending parent profile was not found.';
  end if;

  select coalesce(array_agg(distinct selected_id), array[]::uuid[])
  into selected_student_ids
  from unnest(coalesce(target_student_ids, array[]::uuid[])) selected_id
  where selected_id is not null;

  select count(distinct student_contacts.student_id)
  into matched_student_count
  from public.student_contacts
  where student_contacts.student_id = any(selected_student_ids)
    and public.normalize_school_phone(student_contacts.phone_number) = parent_phone;

  if matched_student_count <> cardinality(selected_student_ids) then
    raise exception 'One or more selected student contacts no longer match this parent phone number.';
  end if;

  for matched_contact in
    select distinct on (student_contacts.student_id)
      student_contacts.student_id,
      student_contacts.relationship,
      student_contacts.is_primary
    from public.student_contacts
    where student_contacts.student_id = any(selected_student_ids)
      and public.normalize_school_phone(student_contacts.phone_number) = parent_phone
    order by
      student_contacts.student_id,
      student_contacts.is_primary desc,
      student_contacts.id
  loop
    select students.parent_id
    into current_primary_parent_id
    from public.students
    where students.id = matched_contact.student_id
    for update;

    make_primary := coalesce(matched_contact.is_primary, false)
      and current_primary_parent_id is null;

    if make_primary then
      update public.students
      set parent_id = target_parent_id
      where id = matched_contact.student_id;

      update public.student_parents
      set is_primary = false
      where student_id = matched_contact.student_id;
    end if;

    insert into public.student_parents (
      student_id,
      parent_id,
      relationship,
      is_primary
    )
    values (
      matched_contact.student_id,
      target_parent_id,
      coalesce(matched_contact.relationship, 'other'),
      make_primary
    )
    on conflict (student_id, parent_id) do update
    set
      relationship = excluded.relationship,
      is_primary = student_parents.is_primary or excluded.is_primary;
  end loop;

  delete from public.student_contacts
  where student_contacts.student_id = any(selected_student_ids)
    and public.normalize_school_phone(student_contacts.phone_number) = parent_phone;

  update public.profiles
  set is_active = true
  where id = target_parent_id;
end;
$$;

revoke all on function public.normalize_school_phone(text) from public;
revoke all on function public.active_parent_exists_by_phone(text) from public;
revoke all on function public.link_secondary_parent_by_phone(uuid, text, text) from public;
revoke all on function public.add_student_contact(uuid, text, text, text) from public;
revoke all on function public.update_student_contact(uuid, text, text, text) from public;
revoke all on function public.approve_parent_profile(uuid, uuid[]) from public;

grant execute on function public.active_parent_exists_by_phone(text) to authenticated;
grant execute on function public.link_secondary_parent_by_phone(uuid, text, text) to authenticated;
grant execute on function public.add_student_contact(uuid, text, text, text) to authenticated;
grant execute on function public.update_student_contact(uuid, text, text, text) to authenticated;
grant execute on function public.approve_parent_profile(uuid, uuid[]) to authenticated;

commit;
