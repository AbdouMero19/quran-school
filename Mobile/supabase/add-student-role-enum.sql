-- Run this statement separately before add-student-role.sql so PostgreSQL can
-- commit the new enum value before functions and policies use it.

alter type public.user_role add value if not exists 'student';
