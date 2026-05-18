-- Fixes: "infinite recursion detected in policy for relation profiles"
-- Run this in Supabase SQL Editor for project vqezljfhqlxekyzfqtyo.

create or replace function public.current_user_role()
returns user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

drop policy if exists "Directors and admins can view all profiles" on public.profiles;
drop policy if exists "Directors can create users" on public.profiles;

create policy "Directors and admins can view all profiles"
  on public.profiles
  for select
  using (public.current_user_role() in ('director', 'admin'));

create policy "Directors can create users"
  on public.profiles
  for insert
  with check (public.current_user_role() = 'director');
