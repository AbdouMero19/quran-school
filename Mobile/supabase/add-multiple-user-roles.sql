-- Allows one phone/password identity to hold more than one school role.
-- Supabase Auth keeps the phone globally unique; role memberships provide the
-- requested phone + role uniqueness without duplicating the authentication user.

begin;

create table if not exists public.profile_roles (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role public.user_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (profile_id, role)
);

insert into public.profile_roles (profile_id, role, is_active)
select id, role, is_active is distinct from false
from public.profiles
on conflict (profile_id, role) do update
set is_active = excluded.is_active;

alter table public.profile_roles enable row level security;

drop policy if exists "Users can view their role memberships" on public.profile_roles;
drop policy if exists "Users can view roles for visible profiles" on public.profile_roles;
drop policy if exists "Directors and admins can view role memberships" on public.profile_roles;

create policy "Users can view their role memberships"
  on public.profile_roles
  for select
  using (profile_id = auth.uid());

create policy "Users can view roles for visible profiles"
  on public.profile_roles
  for select
  using (
    exists (
      select 1
      from public.profiles
      where profiles.id = profile_roles.profile_id
    )
  );

create policy "Directors and admins can view role memberships"
  on public.profile_roles
  for select
  using (public.current_user_role() in ('director', 'admin'));

create or replace function public.sync_profile_role_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profile_roles (profile_id, role, is_active, updated_at)
  values (new.id, new.role, new.is_active is distinct from false, now())
  on conflict (profile_id, role) do update
  set
    is_active = excluded.is_active,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists sync_profile_role_membership on public.profiles;
create trigger sync_profile_role_membership
  after insert or update of role, is_active on public.profiles
  for each row execute function public.sync_profile_role_membership();

create or replace function public.profile_has_role(
  target_profile_id uuid,
  target_role public.user_role,
  require_active boolean default true
)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profile_roles
    where profile_roles.profile_id = target_profile_id
      and profile_roles.role = target_role
      and (not require_active or profile_roles.is_active)
  );
$$;

create or replace function public.get_my_profile_roles()
returns table (assigned_role public.user_role, is_active boolean)
language sql
security definer
set search_path = public
stable
as $$
  select profile_roles.role, profile_roles.is_active
  from public.profile_roles
  where profile_roles.profile_id = auth.uid()
  order by profile_roles.role::text;
$$;

create or replace function public.select_current_user_role(
  target_role public.user_role
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if not public.profile_has_role(auth.uid(), target_role, true) then
    raise exception 'This role is not active for your account.';
  end if;

  update public.profiles
  set
    role = target_role,
    is_active = true
  where id = auth.uid();

  if not found then
    raise exception 'Your profile was not found.';
  end if;
end;
$$;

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
    ('director', 'admin', 'teacher', 'parent') then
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

create or replace function public.active_parent_exists_by_phone(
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
      where profiles.phone_number = public.normalize_school_phone(target_phone_number)
        and public.profile_has_role(profiles.id, 'parent', true)
    );
$$;

create or replace function public.link_secondary_parent_by_phone(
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
  where profiles.phone_number = normalized_phone
    and public.profile_has_role(profiles.id, 'parent', true)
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
    );
$$;

create or replace function public.approve_parent_profile(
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
  join public.profile_roles
    on profile_roles.profile_id = profiles.id
   and profile_roles.role = 'parent'
   and profile_roles.is_active = false
  where profiles.id = target_parent_id
  for update of profiles;

  if parent_phone is null then
    raise exception 'Pending parent role was not found.';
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

  update public.profile_roles
  set
    is_active = true,
    updated_at = now()
  where profile_id = target_parent_id
    and role = 'parent';

  update public.profiles
  set is_active = true
  where id = target_parent_id
    and role = 'parent';
end;
$$;

revoke all on function public.profile_has_role(uuid, public.user_role, boolean) from public;
revoke all on function public.get_my_profile_roles() from public;
revoke all on function public.select_current_user_role(public.user_role) from public;

grant execute on function public.profile_has_role(uuid, public.user_role, boolean) to authenticated;
grant execute on function public.get_my_profile_roles() to authenticated;
grant execute on function public.select_current_user_role(public.user_role) to authenticated;
grant execute on function public.approve_parent_profile(uuid, uuid[]) to authenticated;

commit;
