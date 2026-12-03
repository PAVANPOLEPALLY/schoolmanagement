/*
# School settings + demo data for two schools

1. Purpose
Adds school-profile update support and seeds realistic demo data for two
schools so the platform can be explored end-to-end immediately.

2. Changes
- `schools` gains `principal_name`.
- SECURITY DEFINER function `fn_update_own_school(...)`: lets a school admin
  update only their own school's profile fields.
- New table `platform_settings` (key/value): public read, super-admin write.
- Password changes use supabase.auth.updateUser on the client, so no custom
  password function is created here.

3. Demo data
- Super admin: platform-owner@demo.edu / Password123!
- School A "Sunrise Public School" (active): admin@sunrise.edu / Password123!
- School B "Green Valley High School" (active): admin@greenvalley.edu / Password123!
- Each: academic year, classes 1-10, sections A/B, 6 subjects per class,
  teachers, 30/20 students, grading scales, FA/SA exam schedule for class 5
  with marks, 30 days of attendance, homework, announcements.
- One pending school for the super admin approval queue.
- Demo parent parent@sunrise.edu linked to two students.

4. Security
- fn_update_own_school verifies the caller is school_admin of that school.
- Demo users are regular Supabase auth users (passwords hashed by Supabase).
*/

create table if not exists public.platform_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

drop policy if exists "settings public read" on public.platform_settings;
create policy "settings public read" on public.platform_settings
  for select to authenticated, anon using (true);

drop policy if exists "settings super admin write" on public.platform_settings;
create policy "settings super admin write" on public.platform_settings
  for all to authenticated
  using (public.fn_is_super_admin())
  with check (public.fn_is_super_admin());

grant select on public.platform_settings to authenticated, anon;

alter table public.schools add column if not exists principal_name text;

-- school profile update (own school only, field allowlist)
create or replace function public.fn_update_own_school(
  p_school_id uuid,
  p_name text default null,
  p_phone text default null,
  p_address text default null,
  p_city text default null,
  p_state text default null,
  p_board text default null,
  p_logo_url text default null,
  p_principal_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.school_members
    where user_id = auth.uid() and school_id = p_school_id and role = 'school_admin'
  ) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  update public.schools set
    name = coalesce(p_name, name),
    phone = coalesce(p_phone, phone),
    address = coalesce(p_address, address),
    city = coalesce(p_city, city),
    state = coalesce(p_state, state),
    board = coalesce(p_board, board),
    logo_url = coalesce(p_logo_url, logo_url),
    principal_name = coalesce(p_principal_name, principal_name)
  where id = p_school_id;
end;
$$;

revoke execute on function public.fn_update_own_school(uuid, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.fn_update_own_school(uuid, text, text, text, text, text, text, text, text) to authenticated;

-- =========================================================
-- Demo data seeding (idempotent by email lookups)
-- =========================================================
do $$
declare
  super_email text := 'platform-owner@demo.edu';
  v_school_a uuid; v_school_b uuid;
  v_year_a uuid; v_year_b uuid;
  v_class record; v_section text; v_subj record;
  v_teacher record; v_student record;
  v_exam record; v_mark numeric; v_stu record;
  v_day date; v_status text; v_num int;
  v_counter int;
begin
  -- platform owner (super admin)
  if not exists (select 1 from auth.users where email = super_email) then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_user_meta_data, raw_app_meta_data
    ) values (
      '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
      super_email, crypt('Password123!', gen_salt('bf')),
      now(), now(), now(),
      jsonb_build_object('full_name','Platform Owner'),
      '{"provider":"email","providers":["email"]}'::jsonb
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), (select id from auth.users where email = super_email), super_email,
      jsonb_build_object('sub', (select id::text from auth.users where email = super_email), 'email', super_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end if;

  -- schools
  if not exists (select 1 from public.schools where email = 'admin@sunrise.edu') then
    insert into public.schools (name, email, phone, address, city, state, board, status, plan, principal_name, classes_offered)
    values
      ('Sunrise Public School', 'admin@sunrise.edu', '+91 98400 11223', '12 MG Road', 'Chennai', 'Tamil Nadu', 'CBSE', 'active', 'standard', 'Mrs. Kavitha Raman', 'Classes 1-10');
  end if;
  select id into v_school_a from public.schools where email = 'admin@sunrise.edu';

  if not exists (select 1 from public.schools where email = 'admin@greenvalley.edu') then
    insert into public.schools (name, email, phone, address, city, state, board, status, plan, principal_name, classes_offered)
    values
      ('Green Valley High School', 'admin@greenvalley.edu', '+91 98765 43210', '88 Brigade Street', 'Bengaluru', 'Karnataka', 'ICSE', 'active', 'premium', 'Mr. Anand Kumar', 'Classes 1-10');
  end if;
  select id into v_school_b from public.schools where email = 'admin@greenvalley.edu';

  -- platform office row for super admin membership
  if not exists (select 1 from public.schools where email = 'platform@sms.demo') then
    insert into public.schools (name, email, status)
    values ('Platform Office', 'platform@sms.demo', 'active');
  end if;

  insert into public.school_members (user_id, school_id, role, full_name)
  select u.id, s.id, 'super_admin', 'Platform Owner'
  from auth.users u, public.schools s
  where u.email = super_email and s.email = 'platform@sms.demo'
  on conflict (user_id, school_id) do nothing;

  update public.schools
  set invite_code = upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))
  where invite_code is null;

  -- a pending school awaiting approval
  if not exists (select 1 from public.schools where email = 'office@littleangels.edu') then
    insert into public.schools (name, email, phone, address, city, state, board, status, classes_offered)
    values ('Little Angels School', 'office@littleangels.edu', '+91 90000 55555', '5 Lake View Road', 'Hyderabad', 'Telangana', 'State Board', 'pending', 'Classes 1-7');
  end if;

  -- school admins
  if not exists (select 1 from auth.users where email = 'admin@sunrise.edu') then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data, raw_app_meta_data)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
      'admin@sunrise.edu', crypt('Password123!', gen_salt('bf')), now(), now(), now(),
      jsonb_build_object('full_name','Kavitha Raman'), '{"provider":"email","providers":["email"]}'::jsonb);
  end if;

  if not exists (select 1 from auth.users where email = 'admin@greenvalley.edu') then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data, raw_app_meta_data)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
      'admin@greenvalley.edu', crypt('Password123!', gen_salt('bf')), now(), now(), now(),
      jsonb_build_object('full_name','Anand Kumar'), '{"provider":"email","providers":["email"]}'::jsonb);
  end if;

  insert into public.school_members (user_id, school_id, role, full_name)
  select u.id, v_school_a, 'school_admin', 'Kavitha Raman' from auth.users u where u.email = 'admin@sunrise.edu'
  on conflict (user_id, school_id) do nothing;

  insert into public.school_members (user_id, school_id, role, full_name)
  select u.id, v_school_b, 'school_admin', 'Anand Kumar' from auth.users u where u.email = 'admin@greenvalley.edu'
  on conflict (user_id, school_id) do nothing;

  -- academic years
  if not exists (select 1 from public.academic_years where school_id = v_school_a) then
    insert into public.academic_years (school_id, name, start_date, end_date, is_active)
    values (v_school_a, '2025-2026', '2025-06-01', '2026-03-31', true);
  end if;
  select id into v_year_a from public.academic_years where school_id = v_school_a limit 1;

  if not exists (select 1 from public.academic_years where school_id = v_school_b) then
    insert into public.academic_years (school_id, name, start_date, end_date, is_active)
    values (v_school_b, '2025-2026', '2025-06-01', '2026-03-31', true);
  end if;
  select id into v_year_b from public.academic_years where school_id = v_school_b limit 1;

  -- School A structure: classes, sections, subjects
  if (select count(*) from public.classes where school_id = v_school_a) = 0 then
    for v_num in 1..10 loop
      insert into public.classes (school_id, name, grade_level)
      values (v_school_a, 'Class ' || v_num, v_num);
    end loop;

    for v_class in select id from public.classes where school_id = v_school_a loop
      foreach v_section in array array['A','B'] loop
        insert into public.sections (school_id, class_id, name)
        values (v_school_a, v_class.id, v_section);
      end loop;
      for v_subj in
        select * from (values ('English','ENG'),('Mathematics','MATH'),('Science','SCI'),('Social Studies','SST'),('Hindi','HIN'),('Computer Science','CS'))
        as t(name, code)
      loop
        insert into public.subjects (school_id, class_id, name, code)
        values (v_school_a, v_class.id, v_subj.name, v_subj.code);
      end loop;
    end loop;
  end if;

  -- School B structure
  if (select count(*) from public.classes where school_id = v_school_b) = 0 then
    for v_num in 1..10 loop
      insert into public.classes (school_id, name, grade_level)
      values (v_school_b, 'Class ' || v_num, v_num);
    end loop;

    for v_class in select id from public.classes where school_id = v_school_b loop
      foreach v_section in array array['A','B'] loop
        insert into public.sections (school_id, class_id, name)
        values (v_school_b, v_class.id, v_section);
      end loop;
      for v_subj in
        select * from (values ('English','ENG'),('Mathematics','MATH'),('Physics','PHY'),('Chemistry','CHEM'),('Biology','BIO'),('History','HIS'))
        as t(name, code)
      loop
        insert into public.subjects (school_id, class_id, name, code)
        values (v_school_b, v_class.id, v_subj.name, v_subj.code);
      end loop;
    end loop;
  end if;

  -- grading scales
  if (select count(*) from public.grading_scales where school_id = v_school_a) = 0 then
    insert into public.grading_scales (school_id, grade, min_percent, max_percent, description)
    select v_school_a, g.grade, g.minp, g.maxp, g.descr from (values
      ('A+', 91, 100, 'Outstanding'),
      ('A', 81, 90.99, 'Excellent'),
      ('B', 71, 80.99, 'Very Good'),
      ('C', 61, 70.99, 'Good'),
      ('D', 51, 60.99, 'Satisfactory'),
      ('E', 41, 50.99, 'Needs Improvement'),
      ('F', 0, 40.99, 'Fail')
    ) as g(grade, minp, maxp, descr);
  end if;

  if (select count(*) from public.grading_scales where school_id = v_school_b) = 0 then
    insert into public.grading_scales (school_id, grade, min_percent, max_percent, description)
    select v_school_b, g.grade, g.minp, g.maxp, g.descr from (values
      ('A', 90, 100, 'Distinction'),
      ('B', 75, 89.99, 'First Class'),
      ('C', 60, 74.99, 'Second Class'),
      ('D', 50, 59.99, 'Pass'),
      ('F', 0, 49.99, 'Fail')
    ) as g(grade, minp, maxp, descr);
  end if;

  -- teachers school A
  if (select count(*) from public.teachers where school_id = v_school_a) = 0 then
    for v_teacher in
      select * from (values
        ('Sunitha Iyer', 'T-001', 'teacher.sunitha@sunrise.edu'),
        ('Rajesh Kumar', 'T-002', 'teacher.rajesh@sunrise.edu'),
        ('Meena Sharma', 'T-003', 'teacher.meena@sunrise.edu'),
        ('Arun Prasad', 'T-004', 'teacher.arun@sunrise.edu')
      ) as t(full_name, code, email)
    loop
      if not exists (select 1 from auth.users where email = v_teacher.email) then
        insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data, raw_app_meta_data)
        values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
          v_teacher.email, crypt('Password123!', gen_salt('bf')), now(), now(), now(),
          jsonb_build_object('full_name', v_teacher.full_name), '{"provider":"email","providers":["email"]}'::jsonb);
      end if;

      insert into public.teachers (school_id, user_id, employee_code, full_name, phone, qualification)
      select v_school_a, u.id, v_teacher.code, v_teacher.full_name, '+91 98400 110' || substr(v_teacher.code, 3), 'M.Sc, B.Ed'
      from auth.users u where u.email = v_teacher.email;

      insert into public.school_members (user_id, school_id, role, full_name)
      select u.id, v_school_a, 'teacher', v_teacher.full_name from auth.users u where u.email = v_teacher.email
      on conflict (user_id, school_id) do nothing;
    end loop;
  end if;

  -- students school A (30, class 5)
  if (select count(*) from public.students where school_id = v_school_a) = 0 then
    v_counter := 1;
    for v_student in
      select * from (values
        ('Aarav Menon','male'),('Diya Nair','female'),('Vihaan Reddy','male'),
        ('Anika Krishnan','female'),('Ishaan Pillai','male'),('Kavya Sundaram','female'),
        ('Arjun Balaji','male'),('Sneha Ganesh','female'),('Rohan Desai','male'),
        ('Meera Subramani','female'),('Aditya Rao','male'),('Nithya Lakshmi','female'),
        ('Karthik Venkat','male'),('Pooja Raghavan','female'),('Siddharth Nair','male'),
        ('Aishwarya Das','female'),('Vikram Singh','male'),('Lakshmi Iyer','female'),
        ('Harish Chandra','male'),('Bhavya Menon','female'),('Nikhil George','male'),
        ('Divya Priya','female'),('Sanjay Kumar','male'),('Riya Thomas','female'),
        ('Ajay Varghese','male'),('Shreya Ghosh','female'),('Manoj Kannan','male'),
        ('Deepa Krishnan','female'),('Vivek Anand','male'),('Tanvi Bhatt','female')
      ) as t(full_name, gender)
    loop
      insert into public.students (
        school_id, admission_number, full_name, date_of_birth, gender,
        class_id, section_id, academic_year_id, parent_name, parent_phone, parent_email, address, admission_date
      )
      select v_school_a, 'ADM-2025-' || lpad(v_counter::text, 3, '0'), v_student.full_name,
        ((2014 - (v_counter % 3))::text || '-' || lpad(((v_counter % 12) + 1)::text, 2, '0') || '-15')::date,
        v_student.gender,
        c.id, sec.id, v_year_a,
        'Parent of ' || v_student.full_name, '+91 9' || lpad((840000000 + v_counter * 12345)::text, 9, '0'),
        'parent' || v_counter || '@example.com',
        'Anna Nagar, Chennai', '2025-06-01'::date
      from public.classes c
      join public.sections sec on sec.class_id = c.id and sec.name = case when v_counter % 2 = 0 then 'A' else 'B' end
      where c.school_id = v_school_a and c.grade_level = 5
      limit 1;

      v_counter := v_counter + 1;
    end loop;
  end if;

  -- teacher assignments school A
  if (select count(*) from public.teacher_assignments where school_id = v_school_a) = 0 then
    insert into public.teacher_assignments (school_id, teacher_id, class_id, subject_id, is_class_teacher)
    select v_school_a, t.id, cl.id, su.id, false
    from public.teachers t
    join public.classes cl on cl.school_id = v_school_a and cl.grade_level = 5
    join public.subjects su on su.class_id = cl.id and su.code in ('MATH','SCI')
    where t.full_name in ('Sunitha Iyer','Rajesh Kumar');

    insert into public.teacher_assignments (school_id, teacher_id, class_id, subject_id, is_class_teacher)
    select v_school_a, t.id, cl.id, null, true
    from public.teachers t
    join public.classes cl on cl.school_id = v_school_a and cl.grade_level = 5
    where t.full_name = 'Sunitha Iyer';

    insert into public.teacher_assignments (school_id, teacher_id, class_id, subject_id, is_class_teacher)
    select v_school_a, t.id, cl.id, su.id, false
    from public.teachers t
    join public.classes cl on cl.school_id = v_school_a and cl.grade_level = 5
    join public.subjects su on su.class_id = cl.id and su.code = 'ENG'
    where t.full_name = 'Meena Sharma';
  end if;

  -- examinations school A class 5
  if (select count(*) from public.examinations where school_id = v_school_a) = 0 then
    insert into public.examinations (school_id, academic_year_id, class_id, subject_id, term, name, exam_type, max_marks, weightage, exam_date, is_published)
    select v_school_a, v_year_a, cl.id, su.id, t.term, upper(t.term) || ' - ' || su.name, t.etype, t.maxm, t.wt,
      case t.term
        when 'fa1' then '2025-07-20' when 'fa2' then '2025-09-10' when 'fa3' then '2025-11-15'
        when 'fa4' then '2026-01-10' when 'sa1' then '2025-10-05' else '2026-03-05' end::date,
      t.term in ('fa1','fa2','sa1')
    from public.classes cl
    join public.subjects su on su.class_id = cl.id
    cross join (values
      ('fa1','formative',20,10),
      ('fa2','formative',20,10),
      ('fa3','formative',20,10),
      ('fa4','formative',20,10),
      ('sa1','summative',80,30),
      ('sa2','summative',80,30)
    ) as t(term, etype, maxm, wt)
    where cl.school_id = v_school_a and cl.grade_level = 5
    on conflict do nothing;
  end if;

  -- marks school A (published exams)
  if (select count(*) from public.student_marks where school_id = v_school_a) = 0 then
    for v_exam in select id, max_marks from public.examinations where school_id = v_school_a and is_published = true loop
      for v_stu in select id from public.students where school_id = v_school_a and is_active = true loop
        v_mark := round(v_exam.max_marks * (0.55 + ((abs(hashtext(v_stu.id::text || v_exam.id::text)) % 40))::numeric / 100));
        insert into public.student_marks (school_id, examination_id, student_id, marks, is_absent)
        select v_school_a, v_exam.id, v_stu.id, v_mark, false
        on conflict do nothing;
      end loop;
    end loop;
  end if;

  -- attendance school A last 30 days
  if (select count(*) from public.attendance where school_id = v_school_a) = 0 then
    for v_day in select (current_date - g.n)::date
      from generate_series(0, 29) g(n)
      where extract(dow from (current_date - g.n)) not in (0, 6)
    loop
      for v_stu in select id, class_id, section_id from public.students where school_id = v_school_a and is_active = true loop
        v_status := case (abs(hashtext(v_stu.id::text || v_day::text)) % 100)
          when 0 then 'absent' when 1 then 'late' when 2 then 'half_day' else 'present' end;
        insert into public.attendance (school_id, student_id, class_id, section_id, attendance_date, status)
        values (v_school_a, v_stu.id, v_stu.class_id, v_stu.section_id, v_day, v_status)
        on conflict do nothing;
      end loop;
    end loop;
  end if;

  -- homework + announcements school A
  if (select count(*) from public.homework where school_id = v_school_a) = 0 then
    insert into public.homework (school_id, class_id, subject_id, title, description, due_date)
    select v_school_a, cl.id, su.id, 'Worksheet: ' || su.name, 'Complete the practice worksheet for ' || su.name || '.',
      current_date + 3
    from public.classes cl
    join public.subjects su on su.class_id = cl.id and su.code in ('MATH','SCI')
    where cl.school_id = v_school_a and cl.grade_level = 5;
  end if;

  if (select count(*) from public.announcements where school_id = v_school_a) = 0 then
    insert into public.announcements (school_id, title, body, audience)
    values
      (v_school_a, 'PTA Meeting', 'PTA meeting scheduled this Saturday at 10 AM in the main hall.', 'all'),
      (v_school_a, 'SA1 Results Published', 'SA1 results for Classes 4-6 are now available.', 'parents');
  end if;

  -- teachers school B
  if (select count(*) from public.teachers where school_id = v_school_b) = 0 then
    for v_teacher in
      select * from (values
        ('Deepa Nair', 'T-101', 'teacher.deepa@greenvalley.edu'),
        ('Suresh Babu', 'T-102', 'teacher.suresh@greenvalley.edu')
      ) as t(full_name, code, email)
    loop
      if not exists (select 1 from auth.users where email = v_teacher.email) then
        insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data, raw_app_meta_data)
        values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
          v_teacher.email, crypt('Password123!', gen_salt('bf')), now(), now(), now(),
          jsonb_build_object('full_name', v_teacher.full_name), '{"provider":"email","providers":["email"]}'::jsonb);
      end if;

      insert into public.teachers (school_id, user_id, employee_code, full_name, phone, qualification)
      select v_school_b, u.id, v_teacher.code, v_teacher.full_name, '+91 98765 220' || substr(v_teacher.code, 3), 'M.A, B.Ed'
      from auth.users u where u.email = v_teacher.email;

      insert into public.school_members (user_id, school_id, role, full_name)
      select u.id, v_school_b, 'teacher', v_teacher.full_name from auth.users u where u.email = v_teacher.email
      on conflict (user_id, school_id) do nothing;
    end loop;
  end if;

  -- students school B (20, class 5)
  if (select count(*) from public.students where school_id = v_school_b) = 0 then
    v_counter := 1;
    for v_student in
      select * from (values
        ('Rahul Sharma','male'),('Priya Patel','female'),('Aman Verma','male'),
        ('Sara Khan','female'),('Rohan Gupta','male'),('Anjali Joshi','female'),
        ('Vivek Malhotra','male'),('Neha Kapoor','female'),('Sanjay Jain','male'),
        ('Pooja Bhatt','female'),('Arjun Mehra','male'),('Kiran Shah','female'),
        ('Tarun Saxena','male'),('Ritu Agarwal','female'),('Mohit Bansal','male'),
        ('Swati Rao','female'),('Karan Chowdhury','male'),('Ishita Roy','female'),
        ('Naveen Pillai','male'),('Shalini Iyer','female')
      ) as t(full_name, gender)
    loop
      insert into public.students (
        school_id, admission_number, full_name, date_of_birth, gender,
        class_id, section_id, academic_year_id, parent_name, parent_phone, parent_email, address, admission_date
      )
      select v_school_b, 'GV-2025-' || lpad(v_counter::text, 3, '0'), v_student.full_name,
        ((2014 - (v_counter % 3))::text || '-' || lpad(((v_counter % 12) + 1)::text, 2, '0') || '-15')::date,
        v_student.gender,
        c.id, sec.id, v_year_b,
        'Parent of ' || v_student.full_name, '+91 9' || lpad((870000000 + v_counter * 54321)::text, 9, '0'),
        'gparent' || v_counter || '@example.com',
        'Jayanagar, Bengaluru', '2025-06-01'::date
      from public.classes c
      join public.sections sec on sec.class_id = c.id and sec.name = case when v_counter % 2 = 0 then 'A' else 'B' end
      where c.school_id = v_school_b and c.grade_level = 5
      limit 1;

      v_counter := v_counter + 1;
    end loop;
  end if;

  -- teacher assignments school B
  if (select count(*) from public.teacher_assignments where school_id = v_school_b) = 0 then
    insert into public.teacher_assignments (school_id, teacher_id, class_id, subject_id, is_class_teacher)
    select v_school_b, t.id, cl.id, su.id, false
    from public.teachers t
    join public.classes cl on cl.school_id = v_school_b and cl.grade_level = 5
    join public.subjects su on su.class_id = cl.id and su.code in ('PHY','MATH')
    where t.full_name in ('Deepa Nair','Suresh Babu');
  end if;

  -- exams school B class 5
  if (select count(*) from public.examinations where school_id = v_school_b) = 0 then
    insert into public.examinations (school_id, academic_year_id, class_id, subject_id, term, name, exam_type, max_marks, weightage, exam_date, is_published)
    select v_school_b, v_year_b, cl.id, su.id, t.term, upper(t.term) || ' - ' || su.name, t.etype, t.maxm, t.wt,
      case t.term
        when 'fa1' then '2025-07-20' when 'fa2' then '2025-09-10' when 'fa3' then '2025-11-15'
        when 'fa4' then '2026-01-10' when 'sa1' then '2025-10-05' else '2026-03-05' end::date,
      t.term in ('fa1','fa2')
    from public.classes cl
    join public.subjects su on su.class_id = cl.id
    cross join (values
      ('fa1','formative',20,10),
      ('fa2','formative',20,10),
      ('fa3','formative',20,10),
      ('fa4','formative',20,10),
      ('sa1','summative',80,30),
      ('sa2','summative',80,30)
    ) as t(term, etype, maxm, wt)
    where cl.school_id = v_school_b and cl.grade_level = 5
    on conflict do nothing;
  end if;

  -- marks school B
  if (select count(*) from public.student_marks where school_id = v_school_b) = 0 then
    for v_exam in select id, max_marks from public.examinations where school_id = v_school_b and is_published = true loop
      for v_stu in select id from public.students where school_id = v_school_b and is_active = true loop
        v_mark := round(v_exam.max_marks * (0.50 + ((abs(hashtext(v_stu.id::text || v_exam.id::text)) % 45))::numeric / 100));
        insert into public.student_marks (school_id, examination_id, student_id, marks, is_absent)
        select v_school_b, v_exam.id, v_stu.id, v_mark, false
        on conflict do nothing;
      end loop;
    end loop;
  end if;

  -- attendance school B
  if (select count(*) from public.attendance where school_id = v_school_b) = 0 then
    for v_day in select (current_date - g.n)::date
      from generate_series(0, 29) g(n)
      where extract(dow from (current_date - g.n)) not in (0, 6)
    loop
      for v_stu in select id, class_id, section_id from public.students where school_id = v_school_b and is_active = true loop
        v_status := case (abs(hashtext(v_stu.id::text || v_day::text)) % 100)
          when 5 then 'absent' when 15 then 'late' else 'present' end;
        insert into public.attendance (school_id, student_id, class_id, section_id, attendance_date, status)
        values (v_school_b, v_stu.id, v_stu.class_id, v_stu.section_id, v_day, v_status)
        on conflict do nothing;
      end loop;
    end loop;
  end if;

  -- announcements school B
  if (select count(*) from public.announcements where school_id = v_school_b) = 0 then
    insert into public.announcements (school_id, title, body, audience)
    values (v_school_b, 'Annual Day Rehearsal', 'Rehearsals start next week. Check the notice board for timings.', 'all');
  end if;

  -- demo parent user linked to two students of school A
  if not exists (select 1 from auth.users where email = 'parent@sunrise.edu') then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data, raw_app_meta_data)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
      'parent@sunrise.edu', crypt('Password123!', gen_salt('bf')), now(), now(), now(),
      jsonb_build_object('full_name','Ramesh Menon'), '{"provider":"email","providers":["email"]}'::jsonb);
  end if;

  insert into public.parents (school_id, user_id, full_name, phone)
  select v_school_a, u.id, 'Ramesh Menon', '+91 98400 99887'
  from auth.users u where u.email = 'parent@sunrise.edu'
  on conflict (user_id) do nothing;

  insert into public.student_parents (student_id, parent_id)
  select st.id, p.id
  from auth.users u
  join public.parents p on p.user_id = u.id
  join public.students st on st.school_id = v_school_a and st.full_name in ('Aarav Menon','Diya Nair')
  where u.email = 'parent@sunrise.edu'
  on conflict do nothing;

  insert into public.school_members (user_id, school_id, role, full_name)
  select u.id, v_school_a, 'parent', 'Ramesh Menon'
  from auth.users u where u.email = 'parent@sunrise.edu'
  on conflict (user_id, school_id) do nothing;

  insert into public.platform_settings (key, value) values ('demo_seeded', 'true')
  on conflict (key) do nothing;
end $$;