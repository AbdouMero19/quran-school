-- Keeps profile phone identities canonical and unique.
-- Phone fields for contact-only people remain in student_contacts and are unaffected.

alter table public.profiles
  drop constraint if exists profiles_phone_number_e164_check;

alter table public.profiles
  add constraint profiles_phone_number_e164_check
  check (
    phone_number is null
    or phone_number ~ '^\+213[0-9]{9}$'
  );

create unique index if not exists profiles_phone_number_unique
  on public.profiles (phone_number)
  where phone_number is not null;
