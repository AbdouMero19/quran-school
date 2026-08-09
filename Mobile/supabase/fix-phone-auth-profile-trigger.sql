-- Ensures phone-auth users can be created after profiles.phone_number became required.
-- New Auth users always start as parents; privileged roles are assigned separately.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    role,
    full_name,
    phone_number
  )
  values (
    new.id,
    'parent',
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New User'),
    public.normalize_school_phone(
      coalesce(new.phone, new.raw_user_meta_data ->> 'phone_number')
    )
  );

  return new;
end;
$$;
