-- Removes the unused module model. Existing grades are preserved and remain class-based.
-- Run this once against the linked Supabase project.

begin;

drop table if exists public.class_modules;

alter table public.grades
  drop column if exists module_id;

drop table if exists public.modules;

commit;
