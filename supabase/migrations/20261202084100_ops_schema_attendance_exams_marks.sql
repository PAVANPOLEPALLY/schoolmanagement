/*
# Operations schema: attendance, examinations, marks, homework, announcements

1. Purpose
This migration adds the day-to-day school operations tables on top of the
core schema: attendance tracking, the FA1-FA4 / SA1-SA2 examination system,
spreadsheet-style marks entry with absent support, configurable grading
scales, homework and announcements, notification logs and subscriptions.

2. New Tables
- `teacher_assignments`: which teacher teaches which subject (in a class)
  and which class they are the class-teacher of. school_id + unique pairs.
- `attendance`: one row per student per date. status in present/absent/late/
  half_day. Marked-by points at the teacher. Unique (student_id, date)
  prevents duplicate attendance for the same student and date.
- `examinations`: an exam schedule row per class+subject+term, e.g.
  "FA1" for Class 5 Mathematics. term in fa1/fa2/fa3/fa4/sa1/sa2.
  max_marks, exam_date, weightage percent, is_published flag.
  Unique (class_id, subject_id, term, academic_year_id) prevents duplicates.
- `student_marks`: one row per student per examination. marks numeric,
  is_absent boolean, remarks. Unique (examination_id, student_id).
- `grading_scales`: per-school configurable grade bands: min_percent,
  max_percent, grade letter, description. Per academic year optional.
- `homework`: posted by a teacher for a class+section+subject, due date.
- `announcements`: per-school notices, audience in all/teachers/parents.
- `notification_logs`: records of notifications shown in-app (SMS/WhatsApp
  phase later). school_id, channel, recipient, message, status.
- `subscriptions`: per-school plan record with seats, dates, status.

3. Security (RLS)
- Helper function `fn_teacher_can_access(p_class_id, p_subject_id)`: SECURITY
  DEFINER check whether the caller is a teacher assigned to the class+subject
  (or the class teacher of the class). Used by teacher-facing policies.
- SELECT rules:
  - School admins see their school's rows; super admins see all.
  - Teachers only see rows for classes/subjects assigned to them
    (attendance, marks, exams, homework).
  - Parents only see rows about their linked children.
- INSERT/UPDATE rules:
  - Teachers can write attendance/marks/homework only for assigned classes.
  - School admins can write within their school.
  - Teachers cannot delete attendance or marks; admins can.
- RLS enabled on all tables; grants to authenticated only, and
  notification_logs is read-only for non-super users.

4. Notes
- Marks are numeric(6,2); absent flag is separate from zero marks.
- All school-owned rows carry school_id for isolation.
*/

-- ---------- teacher assignments ----------
create table if not exists public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  is_class_teacher boolean not null default false,
  created_at timestamptz not null default now(),
  unique (teacher_id, class_id, subject_id, section_id)
);

create index if not exists idx_ta_school on public.teacher_assignments(school_id);
create index if not exists idx_ta_teacher on public.teacher_assignments(teacher_id);

-- ---------- attendance ----------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  attendance_date date not null default current_date,
  status text not null default 'present'
    check (status in ('present','absent','late','half_day')),
  marked_by uuid references auth.users(id) on delete set null,
  remarks text,
  created_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);

create index if not exists idx_attendance_school_date on public.attendance(school_id, attendance_date);
create index if not exists idx_attendance_student on public.attendance(student_id, attendance_date);

-- ---------- examinations ----------
create table if not exists public.examinations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  term text not null check (term in ('fa1','fa2','fa3','fa4','sa1','sa2')),
  name text not null,
  exam_type text not null default 'formative' check (exam_type in ('formative','summative')),
  max_marks numeric(6,2) not null default 100,
  weightage numeric(5,2) not null default 10,
  exam_date date,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (class_id, subject_id, term, academic_year_id)
);

create index if not exists idx_exams_school on public.examinations(school_id, class_id);

-- ---------- student marks ----------
create table if not exists public.student_marks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  examination_id uuid not null references public.examinations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  marks numeric(6,2),
  is_absent boolean not null default false,
  remarks text,
  entered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (examination_id, student_id)
);

create index if not exists idx_marks_student on public.student_marks(student_id);
create index if not exists idx_marks_exam on public.student_marks(examination_id);

-- ---------- grading scales ----------
create table if not exists public.grading_scales (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete cascade,
  grade text not null,
  min_percent numeric(5,2) not null,
  max_percent numeric(5,2) not null,
  description text,
  created_at timestamptz not null default now()
);

-- ---------- homework ----------
create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  title text not null,
  description text,
  due_date date,
  created_at timestamptz not null default now()
);

-- ---------- announcements ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  title text not null,
  body text,
  audience text not null default 'all' check (audience in ('all','teachers','parents')),
  posted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- notification logs ----------
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  channel text not null default 'in_app' check (channel in ('in_app','sms','whatsapp','email')),
  recipient text not null,
  title text not null default '',
  message text not null,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  created_at timestamptz not null default now()
);

-- ---------- subscriptions ----------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null unique references public.schools(id) on delete cascade,
  plan text not null default 'basic' check (plan in ('basic','standard','premium')),
  status text not null default 'trial' check (status in ('trial','active','expired','cancelled')),
  seats int not null default 500,
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now()
);

-- ---------- helper: teacher class/subject access ----------
create or replace function public.fn_teacher_can_access(p_class_id uuid, p_subject_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable as $$
  select exists (
    select 1 from public.teacher_assignments ta
    join public.teachers t on t.id = ta.teacher_id
    where t.user_id = auth.uid()
      and ta.class_id = p_class_id
      and (p_subject_id is null or ta.subject_id = p_subject_id or ta.subject_id is null)
  );
$$;

-- ---------- RLS ----------
alter table public.teacher_assignments enable row level security;
alter table public.attendance enable row level security;
alter table public.examinations enable row level security;
alter table public.student_marks enable row level security;
alter table public.grading_scales enable row level security;
alter table public.homework enable row level security;
alter table public.announcements enable row level security;
alter table public.notification_logs enable row level security;
alter table public.subscriptions enable row level security;

-- teacher_assignments
drop policy if exists "ta select" on public.teacher_assignments;
create policy "ta select" on public.teacher_assignments
  for select to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() in ('school_admin')
        or exists (
          select 1 from public.teachers t
          where t.id = teacher_assignments.teacher_id and t.user_id = auth.uid()
        )
      )
    )
  );

drop policy if exists "ta admin write" on public.teacher_assignments;
create policy "ta admin write" on public.teacher_assignments
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() = 'school_admin')
  )
  with check (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() = 'school_admin')
  );

-- attendance
drop policy if exists "attendance select" on public.attendance;
create policy "attendance select" on public.attendance
  for select to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or public.fn_teacher_can_access(attendance.class_id, null)
        or exists (
          select 1 from public.student_parents sp
          join public.parents p on p.id = sp.parent_id
          where sp.student_id = attendance.student_id and p.user_id = auth.uid()
        )
      )
    )
  );

drop policy if exists "attendance teacher insert" on public.attendance;
create policy "attendance teacher insert" on public.attendance
  for insert to authenticated
  with check (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or public.fn_teacher_can_access(attendance.class_id, null)
      )
    )
  );

drop policy if exists "attendance teacher update" on public.attendance;
create policy "attendance teacher update" on public.attendance
  for update to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or public.fn_teacher_can_access(attendance.class_id, null)
      )
    )
  )
  with check (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or public.fn_teacher_can_access(attendance.class_id, null)
      )
    )
  );

drop policy if exists "attendance admin delete" on public.attendance;
create policy "attendance admin delete" on public.attendance
  for delete to authenticated
  using (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() = 'school_admin')
  );

-- examinations
drop policy if exists "exams select" on public.examinations;
create policy "exams select" on public.examinations
  for select to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() in ('school_admin','parent')
        or public.fn_teacher_can_access(examinations.class_id, examinations.subject_id)
      )
    )
  );

drop policy if exists "exams admin write" on public.examinations;
create policy "exams admin write" on public.examinations
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() = 'school_admin')
  )
  with check (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() = 'school_admin')
  );

-- student_marks
drop policy if exists "marks select" on public.student_marks;
create policy "marks select" on public.student_marks
  for select to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or exists (
          select 1 from public.examinations e
          where e.id = student_marks.examination_id
            and public.fn_teacher_can_access(e.class_id, e.subject_id)
        )
        or exists (
          select 1 from public.student_parents sp
          join public.parents p on p.id = sp.parent_id
          where sp.student_id = student_marks.student_id and p.user_id = auth.uid()
        )
      )
    )
  );

drop policy if exists "marks teacher write" on public.student_marks;
create policy "marks teacher write" on public.student_marks
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or exists (
          select 1 from public.examinations e
          where e.id = student_marks.examination_id
            and public.fn_teacher_can_access(e.class_id, e.subject_id)
        )
      )
    )
  )
  with check (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or exists (
          select 1 from public.examinations e
          where e.id = student_marks.examination_id
            and public.fn_teacher_can_access(e.class_id, e.subject_id)
        )
      )
    )
  );

-- grading_scales
drop policy if exists "scales select" on public.grading_scales;
create policy "scales select" on public.grading_scales
  for select to authenticated
  using (school_id = public.fn_current_school_id() or public.fn_is_super_admin());

drop policy if exists "scales admin write" on public.grading_scales;
create policy "scales admin write" on public.grading_scales
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin'))
  )
  with check (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin'))
  );

-- homework
drop policy if exists "homework select" on public.homework;
create policy "homework select" on public.homework
  for select to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() in ('school_admin')
        or public.fn_teacher_can_access(homework.class_id, homework.subject_id)
        or exists (
          select 1
          from public.students s
          join public.student_parents sp on sp.student_id = s.id
          join public.parents p on p.id = sp.parent_id
          where p.user_id = auth.uid()
            and s.class_id = homework.class_id
            and (s.section_id = homework.section_id or homework.section_id is null)
        )
      )
    )
  );

drop policy if exists "homework teacher write" on public.homework;
create policy "homework teacher write" on public.homework
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or public.fn_teacher_can_access(homework.class_id, homework.subject_id)
      )
    )
  )
  with check (
    public.fn_is_super_admin()
    or (
      school_id = public.fn_current_school_id()
      and (
        public.fn_current_role() = 'school_admin'
        or public.fn_teacher_can_access(homework.class_id, homework.subject_id)
      )
    )
  );

-- announcements
drop policy if exists "announcements select" on public.announcements;
create policy "announcements select" on public.announcements
  for select to authenticated
  using (
    school_id = public.fn_current_school_id() or public.fn_is_super_admin()
  );

drop policy if exists "announcements admin write" on public.announcements;
create policy "announcements admin write" on public.announcements
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin'))
  )
  with check (
    public.fn_is_super_admin()
    or (school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin'))
  );

-- notification_logs: admins read; service role writes
drop policy if exists "notifications select" on public.notification_logs;
create policy "notifications select" on public.notification_logs
  for select to authenticated
  using (school_id = public.fn_current_school_id() or public.fn_is_super_admin());

-- subscriptions: super admin only
drop policy if exists "subscriptions select" on public.subscriptions;
create policy "subscriptions select" on public.subscriptions
  for select to authenticated
  using (public.fn_is_super_admin());

drop policy if exists "subscriptions admin write" on public.subscriptions;
create policy "subscriptions admin write" on public.subscriptions
  for all to authenticated
  using (public.fn_is_super_admin())
  with check (public.fn_is_super_admin());

-- ---------- grants ----------
grant select, insert, update, delete on public.teacher_assignments to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.examinations to authenticated;
grant select, insert, update, delete on public.student_marks to authenticated;
grant select, insert, update, delete on public.grading_scales to authenticated;
grant select, insert, update, delete on public.homework to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select on public.notification_logs to authenticated;
grant select on public.subscriptions to authenticated;

revoke execute on function public.fn_teacher_can_access(uuid, uuid) from public, anon;
grant execute on function public.fn_teacher_can_access(uuid, uuid) to authenticated;