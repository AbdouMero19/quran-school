-- Keeps existing grade history while simplifying grades to one score and five types.

begin;

alter type public.grade_type rename to grade_type_legacy;

create type public.grade_type as enum (
  'participation',
  'attendance',
  'memorization',
  'discipline',
  'exam'
);

alter table public.grades
  alter column grade_type type public.grade_type
  using (
    case grade_type::text
      when 'quiz' then 'memorization'
      when 'assignment' then 'discipline'
      when 'participation' then 'participation'
      when 'exam' then 'exam'
      else 'participation'
    end
  )::public.grade_type;

update public.grades
set score = trim(score) || '/' || max_score::text
where max_score is not null
  and score !~ '/'
  and trim(score) ~ '^[0-9]+([.,][0-9]+)?$';

alter table public.grades
  drop column if exists max_score;

drop type public.grade_type_legacy;

commit;
