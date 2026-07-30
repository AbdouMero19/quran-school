-- Stores mobile push tokens used for announcement and parent absence alerts.
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null check (platform in ('android', 'ios')),
  device_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_tokens_active_user_idx
  on public.push_tokens(user_id)
  where is_active = true;

alter table public.push_tokens enable row level security;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_push_tokens_updated_at on public.push_tokens;
create trigger touch_push_tokens_updated_at
  before update on public.push_tokens
  for each row execute function public.touch_updated_at();

drop policy if exists "Users can view their own push tokens"
  on public.push_tokens;

create policy "Users can view their own push tokens"
  on public.push_tokens
  for select
  using (user_id = auth.uid());

create or replace function public.register_push_token(
  target_expo_push_token text,
  target_platform text,
  target_device_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'You must be signed in to register notifications.';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = current_user_id
      and profiles.is_active is distinct from false
  ) then
    raise exception 'An active profile is required for notifications.';
  end if;

  if target_expo_push_token is null
    or length(trim(target_expo_push_token)) < 20 then
    raise exception 'A valid Expo push token is required.';
  end if;

  if target_platform not in ('android', 'ios') then
    raise exception 'Unsupported notification platform.';
  end if;

  insert into public.push_tokens (
    user_id,
    expo_push_token,
    platform,
    device_name,
    is_active
  )
  values (
    current_user_id,
    trim(target_expo_push_token),
    target_platform,
    nullif(trim(target_device_name), ''),
    true
  )
  on conflict (expo_push_token)
  do update set
    user_id = excluded.user_id,
    platform = excluded.platform,
    device_name = excluded.device_name,
    is_active = true,
    updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(
  target_expo_push_token text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  update public.push_tokens
  set
    is_active = false,
    updated_at = now()
  where user_id = auth.uid()
    and expo_push_token = trim(target_expo_push_token);
end;
$$;

revoke all on public.push_tokens from anon, authenticated;
revoke all on function public.register_push_token(text, text, text)
  from public;
revoke all on function public.unregister_push_token(text)
  from public;

grant select on public.push_tokens to authenticated;
grant execute on function public.register_push_token(text, text, text)
  to authenticated;
grant execute on function public.unregister_push_token(text)
  to authenticated;
