-- Allows grade records to be based on classes without requiring a module.
-- Run this in Supabase SQL Editor if saving class-based grades fails with module_id errors.

alter table public.grades
  alter column module_id drop not null;
