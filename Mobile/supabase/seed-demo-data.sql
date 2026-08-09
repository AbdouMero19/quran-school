-- Creates a complete, repeatable client-presentation dataset.
-- Auth users and profiles are created by scripts/seed-demo-data.ps1 first.

drop function if exists public.seed_demo_school_data(
  uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid,
  uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid
);

create or replace function public.seed_demo_school_data(
  director_primary_id uuid,
  director_secondary_id uuid,
  admin_id uuid,
  teacher_youcef_id uuid,
  teacher_fatima_id uuid,
  teacher_mohamed_id uuid,
  parent_karim_id uuid,
  parent_nadia_id uuid,
  parent_samir_id uuid,
  parent_leila_id uuid,
  parent_mourad_id uuid,
  parent_amel_id uuid,
  parent_rachid_id uuid,
  parent_salima_id uuid,
  parent_hakim_id uuid,
  parent_yasmine_id uuid,
  parent_soraya_id uuid,
  student_anas_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  beginner_class constant uuid := '10000000-0000-0000-0000-000000000001';
  intermediate_class constant uuid := '10000000-0000-0000-0000-000000000002';
  advanced_class constant uuid := '10000000-0000-0000-0000-000000000003';
begin
  truncate table
    public.absence_reads,
    public.announcement_reads,
    public.announcements,
    public.class_schedules,
    public.enrollment_history,
    public.grades,
    public.push_tokens,
    public.student_absences,
    public.student_contacts,
    public.student_medical_information,
    public.student_parents,
    public.students,
    public.classes
  restart identity cascade;

  delete from public.grading_types;
  insert into public.grading_types (
    id, name_en, name_ar, is_active, display_order, created_by
  ) values
    ('participation', 'Participation', 'المشاركة', true, 10, director_primary_id),
    ('attendance', 'Attendance', 'الحضور', true, 20, director_primary_id),
    ('memorization', 'Memorization', 'الحفظ', true, 30, director_primary_id),
    ('discipline', 'Discipline', 'الانضباط', true, 40, director_primary_id),
    ('exam', 'Exam', 'الاختبار', true, 50, director_primary_id),
    ('tajweed', 'Tajweed mastery', 'إتقان التجويد', true, 60, director_primary_id);

  insert into public.classes (
    id, name, description, teacher_id, capacity, current_students, is_active
  ) values
    (beginner_class, 'مجموعة التلاوة والقراءة', 'تعلم الحروف وقراءة السور القصيرة وتصحيح التلاوة.', teacher_youcef_id, 20, 4, true),
    (intermediate_class, 'مجموعة الحفظ والمراجعة', 'حفظ القرآن ومراجعة المحفوظ مع تطبيق أحكام التجويد.', teacher_fatima_id, 20, 4, true),
    (advanced_class, 'مجموعة التجويد المتقدم', 'تلاوة متقدمة وتطبيق أحكام التجويد ومراجعة السور الطويلة.', teacher_mohamed_id, 18, 3, true);

  insert into public.class_schedules (
    class_id, day_of_week, start_time, end_time, location, notes, is_active
  ) values
    (beginner_class, 'sunday', '16:00', '18:00', 'القاعة 1', 'القراءة والحفظ', true),
    (beginner_class, 'tuesday', '16:00', '18:00', 'القاعة 1', 'حصة المراجعة', true),
    (beginner_class, 'thursday', '16:00', '18:00', 'القاعة 1', 'التقييم الأسبوعي', true),
    (intermediate_class, 'monday', '17:00', '19:00', 'القاعة 2', 'حفظ جديد', true),
    (intermediate_class, 'wednesday', '17:00', '19:00', 'القاعة 2', 'المراجعة والتجويد', true),
    (intermediate_class, 'saturday', '09:00', '11:00', 'القاعة الكبرى', 'تلاوة جماعية', true),
    (advanced_class, 'sunday', '18:00', '20:00', 'القاعة الكبرى', 'التجويد المتقدم', true),
    (advanced_class, 'tuesday', '18:00', '20:00', 'القاعة الكبرى', 'تلاوة فردية', true),
    (advanced_class, 'thursday', '18:00', '20:00', 'القاعة الكبرى', 'التقييم الأسبوعي', true);

  insert into public.students (
    id, first_name, last_name, date_of_birth, gender,
    government_school_level, orphan_status, parents_marital_status,
    address, parent_id, class_id, enrollment_date, status, notes
  ) values
    ('20000000-0000-0000-0000-000000000001', 'آدم', 'حداد', '2017-03-14', 'male', 'primary', 'not_orphaned', 'together', 'الأبيار، الجزائر', parent_karim_id, beginner_class, current_date - 300, 'active', 'طالب متحمس يستمتع بالتلاوة الجماعية.'),
    ('20000000-0000-0000-0000-000000000002', 'لينا', 'حداد', '2019-08-22', 'female', 'primary', 'not_orphaned', 'together', 'الأبيار، الجزائر', parent_nadia_id, beginner_class, current_date - 210, 'active', null),
    ('20000000-0000-0000-0000-000000000003', 'ياسين', 'بن علي', '2016-11-05', 'male', 'primary', 'not_orphaned', 'divorced', 'حيدرة، الجزائر', parent_samir_id, beginner_class, current_date - 420, 'active', 'يجب إرسال أخبار المدرسة إلى كلا الوالدين.'),
    ('20000000-0000-0000-0000-000000000004', 'مريم', 'سعيدي', '2018-01-30', 'female', 'primary', 'not_orphaned', 'together', 'القبة، الجزائر', parent_amel_id, beginner_class, current_date - 180, 'active', null),
    ('20000000-0000-0000-0000-000000000005', 'إسماعيل', 'بوزيد', '2014-06-18', 'male', 'secondary', 'not_orphaned', 'together', 'باب الزوار، الجزائر', parent_rachid_id, intermediate_class, current_date - 520, 'active', null),
    ('20000000-0000-0000-0000-000000000006', 'آية', 'بوزيد', '2015-09-09', 'female', 'secondary', 'not_orphaned', 'together', 'باب الزوار، الجزائر', parent_salima_id, intermediate_class, current_date - 480, 'active', 'تحمل بخاخ الربو في حقيبتها.'),
    ('20000000-0000-0000-0000-000000000007', 'ريان', 'منصوري', '2013-12-12', 'male', 'secondary', 'not_orphaned', 'separated', 'بئر مراد رايس، الجزائر', parent_hakim_id, intermediate_class, current_date - 610, 'active', 'يستفيد من وقت إضافي للقراءة.'),
    ('20000000-0000-0000-0000-000000000008', 'نور', 'بن علي', '2014-04-27', 'female', 'secondary', 'not_orphaned', 'divorced', 'حيدرة، الجزائر', parent_leila_id, intermediate_class, current_date - 365, 'active', null),
    ('20000000-0000-0000-0000-000000000009', 'أنس', 'حداد', '2011-02-11', 'male', 'high_school', 'not_orphaned', 'together', 'الأبيار، الجزائر', parent_karim_id, advanced_class, current_date - 900, 'active', 'يستعد لمسابقة التلاوة السنوية.'),
    ('20000000-0000-0000-0000-000000000010', 'سارة', 'سعيدي', '2012-07-19', 'female', 'secondary', 'not_orphaned', 'together', 'القبة، الجزائر', parent_mourad_id, advanced_class, current_date - 760, 'active', null),
    ('20000000-0000-0000-0000-000000000011', 'بلال', 'منصوري', '2010-10-03', 'male', 'high_school', 'not_orphaned', 'separated', 'بئر مراد رايس، الجزائر', parent_hakim_id, advanced_class, current_date - 840, 'active', null),
    ('20000000-0000-0000-0000-000000000012', 'أمير', 'تواتي', '2018-05-25', 'male', 'primary', 'father_deceased', 'not_provided', 'بئر خادم، الجزائر', parent_soraya_id, null, current_date, 'pending', 'تسجيل الولي في انتظار الموافقة وتعيين المجموعة.'),
    ('20000000-0000-0000-0000-000000000013', 'عثمان', 'بن علي', '2008-03-08', 'male', 'high_school', 'not_orphaned', 'divorced', 'حيدرة، الجزائر', parent_samir_id, advanced_class, current_date - 1500, 'graduated', 'أتم برنامج التلاوة المتقدمة.'),
    ('20000000-0000-0000-0000-000000000014', 'هبة', 'بوزيد', '2013-01-16', 'female', 'secondary', 'not_orphaned', 'together', 'باب الزوار، الجزائر', parent_salima_id, intermediate_class, current_date - 600, 'inactive', 'توقفت مؤقتا عن الحضور.');

  update public.students
  set profile_id = student_anas_id
  where id = '20000000-0000-0000-0000-000000000009';

  insert into public.student_parents (
    student_id, parent_id, relationship, is_primary
  ) values
    ('20000000-0000-0000-0000-000000000001', parent_karim_id, 'father', true),
    ('20000000-0000-0000-0000-000000000001', parent_nadia_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000002', parent_nadia_id, 'mother', true),
    ('20000000-0000-0000-0000-000000000002', parent_karim_id, 'father', false),
    ('20000000-0000-0000-0000-000000000003', parent_samir_id, 'father', true),
    ('20000000-0000-0000-0000-000000000003', parent_leila_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000004', parent_amel_id, 'mother', true),
    ('20000000-0000-0000-0000-000000000004', parent_mourad_id, 'father', false),
    ('20000000-0000-0000-0000-000000000005', parent_rachid_id, 'father', true),
    ('20000000-0000-0000-0000-000000000005', parent_salima_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000006', parent_salima_id, 'mother', true),
    ('20000000-0000-0000-0000-000000000006', parent_rachid_id, 'father', false),
    ('20000000-0000-0000-0000-000000000007', parent_hakim_id, 'father', true),
    ('20000000-0000-0000-0000-000000000007', parent_yasmine_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000008', parent_leila_id, 'mother', true),
    ('20000000-0000-0000-0000-000000000008', parent_samir_id, 'father', false),
    ('20000000-0000-0000-0000-000000000009', parent_karim_id, 'father', true),
    ('20000000-0000-0000-0000-000000000009', parent_nadia_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000010', parent_mourad_id, 'father', true),
    ('20000000-0000-0000-0000-000000000010', parent_amel_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000011', parent_hakim_id, 'father', true),
    ('20000000-0000-0000-0000-000000000011', parent_yasmine_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000012', parent_soraya_id, 'mother', true),
    ('20000000-0000-0000-0000-000000000013', parent_samir_id, 'father', true),
    ('20000000-0000-0000-0000-000000000013', parent_leila_id, 'mother', false),
    ('20000000-0000-0000-0000-000000000014', parent_salima_id, 'mother', true),
    ('20000000-0000-0000-0000-000000000014', parent_rachid_id, 'father', false),
    ('20000000-0000-0000-0000-000000000001', teacher_youcef_id, 'other', false);

  insert into public.student_contacts (
    student_id, full_name, phone_number, relationship, is_primary, created_by
  ) values
    ('20000000-0000-0000-0000-000000000001', 'عائشة حداد', '+213661000001', 'other', false, parent_karim_id),
    ('20000000-0000-0000-0000-000000000004', 'فريد سعيدي', '+213661000002', 'other', false, parent_amel_id),
    ('20000000-0000-0000-0000-000000000012', 'خالد تواتي', '+213661000003', 'other', false, parent_soraya_id),
    ('20000000-0000-0000-0000-000000000010', 'ثريا تواتي', '+213553000011', 'mother', false, director_primary_id);

  insert into public.student_medical_information (
    student_id, no_medical_information, updated_by
  )
  select id, true, director_primary_id
  from public.students;

  update public.student_medical_information
  set no_medical_information = false,
      allergies = 'حساسية من الفول السوداني وبعض المكسرات.',
      emergency_instructions = 'الاتصال بالوالدين واتباع خطة التعامل مع الحساسية.',
      updated_by = parent_karim_id
  where student_id = '20000000-0000-0000-0000-000000000001';

  update public.student_medical_information
  set no_medical_information = false,
      chronic_conditions = 'ربو خفيف.',
      regular_medication = 'بخاخ سالبوتامول عند الحاجة.',
      emergency_instructions = 'السماح باستعمال البخاخ والاتصال بالأم إذا استمرت الأعراض.',
      updated_by = parent_salima_id
  where student_id = '20000000-0000-0000-0000-000000000006';

  update public.student_medical_information
  set no_medical_information = false,
      support_needs = 'يحتاج إلى وقت إضافي للقراءة وتعليمات مكتوبة ومختصرة.',
      updated_by = parent_hakim_id
  where student_id = '20000000-0000-0000-0000-000000000007';

  insert into public.enrollment_history (student_id, class_id, enrolled_at)
  select id, class_id, enrollment_date::timestamptz
  from public.students
  where class_id is not null;

  insert into public.grades (
    student_id, class_id, teacher_id,
    grade_type, score, evaluation_date, notes
  )
  select
    students.id,
    students.class_id,
    classes.teacher_id,
    grade_rows.grade_type::text,
    grade_rows.score,
    current_date - grade_rows.days_ago,
    grade_rows.notes
  from public.students
  join public.classes on classes.id = students.class_id
  cross join (
    values
      ('participation', 'Excellent', 7, 'مشاركة فعالة.'),
      ('attendance', 'Very Good', 14, 'مواظبة جيدة على الحضور.'),
      ('memorization', '18/20', 21, 'تقدم جيد في الحفظ.'),
      ('discipline', 'Excellent', 32, 'سلوك وانضباط ممتازان.'),
      ('exam', '17/20', 48, 'نتيجة عامة ممتازة.'),
      ('tajweed', 'Very Good', 12, 'تطبيق جيد لأحكام التجويد مع تقدم واضح.')
  ) as grade_rows(grade_type, score, days_ago, notes);

  insert into public.student_absences (
    id, student_id, class_id, teacher_id, absence_date, notes
  ) values
    ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', beginner_class, teacher_youcef_id, current_date - 3, 'موعد عائلي.'),
    ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', beginner_class, teacher_youcef_id, current_date - 10, 'أبلغ الولي عن مرضها.'),
    ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', beginner_class, teacher_youcef_id, current_date - 17, null),
    ('40000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000006', intermediate_class, teacher_fatima_id, current_date - 5, 'موعد طبي.'),
    ('40000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000007', intermediate_class, teacher_fatima_id, current_date - 23, null),
    ('40000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000010', advanced_class, teacher_mohamed_id, current_date - 2, 'سفر مع العائلة.'),
    ('40000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000011', advanced_class, teacher_mohamed_id, current_date - 31, null);

  insert into public.absence_reads (absence_id, parent_id, first_seen_at) values
    ('40000000-0000-0000-0000-000000000002', parent_nadia_id, now() - interval '8 days'),
    ('40000000-0000-0000-0000-000000000003', parent_samir_id, now() - interval '15 days'),
    ('40000000-0000-0000-0000-000000000004', parent_salima_id, now() - interval '4 days'),
    ('40000000-0000-0000-0000-000000000005', parent_hakim_id, now() - interval '20 days'),
    ('40000000-0000-0000-0000-000000000007', parent_hakim_id, now() - interval '29 days');

  insert into public.announcements (
    id, title, content, author_id, target_audience,
    target_class_id, is_published, published_at
  ) values
    ('30000000-0000-0000-0000-000000000001', 'مرحبا بكم في الفصل الدراسي', 'تسير الحصص وفق الجدول الجديد، ونتمنى لجميع الطلاب فصلا موفقا.', director_primary_id, 'all', null, true, now() - interval '2 hours'),
    ('30000000-0000-0000-0000-000000000002', 'اجتماع الأولياء', 'ندعو الأولياء إلى اجتماع قصير يوم الخميس بعد نهاية آخر حصة.', admin_id, 'specific_roles', null, true, now() - interval '1 day'),
    ('30000000-0000-0000-0000-000000000003', 'اجتماع تنسيق الأساتذة', 'يبدأ الاجتماع الأسبوعي للأساتذة يوم السبت على الساعة 12:00 في القاعة الكبرى.', director_secondary_id, 'specific_roles', null, true, now() - interval '2 days'),
    ('30000000-0000-0000-0000-000000000004', 'خطة مراجعة مجموعة التلاوة', 'يرجى مراجعة سورة الفاتحة والسور الثلاث القصيرة قبل يوم الخميس.', teacher_youcef_id, 'specific_class', beginner_class, true, now() - interval '3 days'),
    ('30000000-0000-0000-0000-000000000005', 'مسابقة التلاوة السنوية', 'فتح التسجيل في مسابقة التلاوة السنوية على مستوى إدارة المدرسة.', director_primary_id, 'all', null, true, now() - interval '14 days'),
    ('30000000-0000-0000-0000-000000000006', 'مسودة إعلان العطلة', 'سيتم تأكيد التواريخ قبل نشر هذا الإعلان.', admin_id, 'all', null, false, now());

  insert into public.announcement_roles (announcement_id, role) values
    ('30000000-0000-0000-0000-000000000002', 'parent'),
    ('30000000-0000-0000-0000-000000000002', 'student'),
    ('30000000-0000-0000-0000-000000000003', 'teacher');

  insert into public.announcement_reads (announcement_id, user_id, first_seen_at) values
    ('30000000-0000-0000-0000-000000000001', director_secondary_id, now() - interval '1 hour'),
    ('30000000-0000-0000-0000-000000000001', admin_id, now() - interval '1 hour'),
    ('30000000-0000-0000-0000-000000000001', teacher_youcef_id, now() - interval '1 hour'),
    ('30000000-0000-0000-0000-000000000001', parent_karim_id, now() - interval '1 hour'),
    ('30000000-0000-0000-0000-000000000002', parent_nadia_id, now() - interval '12 hours'),
    ('30000000-0000-0000-0000-000000000002', parent_salima_id, now() - interval '12 hours'),
    ('30000000-0000-0000-0000-000000000003', teacher_fatima_id, now() - interval '1 day'),
    ('30000000-0000-0000-0000-000000000003', teacher_mohamed_id, now() - interval '1 day'),
    ('30000000-0000-0000-0000-000000000004', parent_karim_id, now() - interval '2 days'),
    ('30000000-0000-0000-0000-000000000004', parent_nadia_id, now() - interval '2 days'),
    ('30000000-0000-0000-0000-000000000005', director_secondary_id, now() - interval '10 days'),
    ('30000000-0000-0000-0000-000000000005', parent_hakim_id, now() - interval '10 days');

  return jsonb_build_object(
    'announcements', (select count(*) from public.announcements),
    'classes', (select count(*) from public.classes),
    'grades', (select count(*) from public.grades),
    'gradingTypes', (select count(*) from public.grading_types),
    'parents', 11,
    'schedules', (select count(*) from public.class_schedules),
    'students', (select count(*) from public.students),
    'teachers', 3,
    'studentAccounts', 1,
    'absences', (select count(*) from public.student_absences)
  );
end;
$$;

revoke all on function public.seed_demo_school_data(
  uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid,
  uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid
) from public;
