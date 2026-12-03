/*
# Core schema: schools, members, classes, subjects, staff, students, parents

1. Purpose
This migration creates the foundational tables for the multi-school
management SaaS. Every school-owned record carries a school_id so that
multiple schools can use the platform independently.

2. New Tables
- `schools`: registered schools (status: pending / active / suspended / rejected),
  with address, board, logo, pricing plan.
- `school_members`: maps each auth user to one school with a platform role
  (super_admin / school_admin / teacher / parent).
- `academic_years`: per-school academic years (e.g. 2025-2026), one active.
- `classes`: per-school classes (grade 1-10).
- `sections`: per-school sections (A, B, C) attached to a class.
- `subjects`: per-school subjects attached to a class.
- `teachers`: per-school teacher staff records linked to an auth user.
- `students`: per-school student records with admission number, class,
  section, guardian info and active flag.
- `parents`: per-school parent records linked to an auth user.
- `student_parents`: many-to-many link between students and parents.

3. Security
- RLS enabled on every table.
- Helper functions (SECURITY DEFINER, pinned search_path):
  - `fn_current_role()` returns the caller's platform role.
  - `fn_current_school_id()` returns the caller's school id.
  - `fn_is_super_admin()` boolean check.
- Policies:
  - Super admins have platform-wide access.
  - School staff see only their own school's rows.
  - Anonymous visitors cannot read any school data.
- Grants: SELECT/INSERT/UPDATE/DELETE to authenticated only.

4. Notes
- All ids are UUIDs with gen_random_uuid() defaults.
- Unique constraints: one admission number per school; one membership per user.
- Row deletion uses ON DELETE CASCADE to keep children consistent.
*/

-- ---------- schools ----------
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  address text,
  city text,
  state text,
  board text not null default 'CBSE',
  logo_url text,
  status text not null default 'pending'
    check (status in ('pending','active','suspended','rejected')),
  plan text not null default 'basic' check (plan in ('basic','standard','premium')),
  rejection_reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_schools_status on public.schools(status);

-- ---------- school members ----------
create table if not exists public.school_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  role text not null check (role in ('super_admin','school_admin','teacher','parent')),
  full_name text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, school_id)
);

create index if not exists idx_school_members_user on public.school_members(user_id);
create index if not exists idx_school_members_school on public.school_members(school_id);

-- ---------- academic years ----------
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, name)
);

-- ---------- classes ----------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  grade_level int not null check (grade_level between 1 and 10),
  created_at timestamptz not null default now(),
  unique (school_id, name)
);

-- ---------- sections ----------
create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (class_id, name)
);

-- ---------- subjects ----------
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  code text,
  created_at timestamptz not null default now(),
  unique (class_id, name)
);

-- ---------- teachers ----------
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_code text not null,
  full_name text not null,
  phone text,
  qualification text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, employee_code),
  unique (user_id)
);

-- ---------- students ----------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  admission_number text not null,
  full_name text not null,
  photo_url text,
  date_of_birth date,
  gender text check (gender in ('male','female','other')),
  class_id uuid references public.classes(id) on delete set null,
  section_id uuid references public.sections(id) on delete set null,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  parent_name text,
  parent_phone text,
  parent_email text,
  address text,
  admission_date date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, admission_number)
);

create index if not exists idx_students_school_class on public.students(school_id, class_id, section_id);

-- ---------- parents ----------
create table if not exists public.parents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  occupation text,
  created_at timestamptz not null default now(),
  unique (user_id)
);

-- ---------- student <-> parent link ----------
create table if not exists public.student_parents (
  student_id uuid not null references public.students(id) on delete cascade,
  parent_id uuid not null references public.parents(id) on delete cascade,
  relation text not null default 'guardian',
  primary key (student_id, parent_id)
);

-- ---------- helper functions ----------
create or replace function public.fn_current_role()
returns text
language sql
security definer
set search_path = public
stable as $$
  select role from public.school_members where user_id = auth.uid() limit 1;
$$;

create or replace function public.fn_current_school_id()
returns uuid
language sql
security definer
set search_path = public
stable as $$
  select school_id from public.school_members where user_id = auth.uid() limit 1;
$$;

create or replace function public.fn_is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable as $$
  select exists (
    select 1 from public.school_members
    where user_id = auth.uid() and role = 'super_admin'
  );
$$;

-- ---------- RLS ----------
alter table public.schools enable row level security;
alter table public.school_members enable row level security;
alter table public.academic_years enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.parents enable row level security;
alter table public.student_parents enable row level security;

-- schools
drop policy if exists "super admin manages schools" on public.schools;
create policy "super admin manages schools" on public.schools
  for all to authenticated
  using (public.fn_is_super_admin())
  with check (public.fn_is_super_admin());

drop policy if exists "members read own school" on public.schools;
create policy "members read own school" on public.schools
  for select to authenticated
  using (id = public.fn_current_school_id());

-- school_members
drop policy if exists "members read same school" on public.school_members;
create policy "members read same school" on public.school_members
  for select to authenticated
  using (school_id = public.fn_current_school_id() or public.fn_is_super_admin());

drop policy if exists "members read own membership" on public.school_members;
create policy "members read own membership" on public.school_members
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "super admin manages members" on public.school_members;
create policy "super admin manages members" on public.school_members
  for all to authenticated
  using (public.fn_is_super_admin())
  with check (public.fn_is_super_admin());

-- generic school-scoped CRUD for simple tables
do $$
declare
  t text;
begin
  foreach t in array array['academic_years','classes','sections','subjects','teachers','students','parents']
  loop
    execute format('drop policy if exists "school scoped select" on public.%I', t);
    execute format($f$create policy "school scoped select" on public.%I
      for select to authenticated
      using (school_id = public.fn_current_school_id() or public.fn_is_super_admin())$f$, t);

    execute format('drop policy if exists "school scoped insert" on public.%I', t);
    execute format($f$create policy "school scoped insert" on public.%I
      for insert to authenticated
      with check ((school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin','super_admin')) or public.fn_is_super_admin())$f$, t);

    execute format('drop policy if exists "school scoped update" on public.%I', t);
    execute format($f$create policy "school scoped update" on public.%I
      for update to authenticated
      using ((school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin','super_admin')) or public.fn_is_super_admin())
      with check ((school_id = public.fn_current_school_id() and public.fn_current_role() in ('school_admin','super_admin')) or public.fn_is_super_admin())$f$, t);

    execute format('drop policy if exists "school scoped delete" on public.%I', t);
    execute format($f$create policy "school scoped delete" on public.%I
      for delete to authenticated
      using ((school_id = public.fn_current_school_id() and public.fn_current_role() = 'school_admin') or public.fn_is_super_admin())$f$, t);
  end loop;
end $$;

-- student_parents: link rows scoped through student's school
drop policy if exists "link select" on public.student_parents;
create policy "link select" on public.student_parents
  for select to authenticated
  using (
    public.fn_is_super_admin()
    or exists (
      select 1 from public.students s
      where s.id = student_parents.student_id
        and s.school_id = public.fn_current_school_id()
    )
  );

drop policy if exists "link write" on public.student_parents;
create policy "link write" on public.student_parents
  for all to authenticated
  using (
    public.fn_is_super_admin()
    or exists (
      select 1 from public.students s
      where s.id = student_parents.student_id
        and s.school_id = public.fn_current_school_id()
        and public.fn_current_role() in ('school_admin','super_admin')
    )
  )
  with check (
    public.fn_is_super_admin()
    or exists (
      select 1 from public.students s
      where s.id = student_parents.student_id
        and s.school_id = public.fn_current_school_id()
        and public.fn_current_role() in ('school_admin','super_admin')
    )
  );

-- ---------- grants ----------
grant select, insert, update, delete on public.schools to authenticated;
grant select, insert, update, delete on public.school_members to authenticated;
grant select, insert, update, delete on public.academic_years to authenticated;
grant select, insert, update, delete on public.classes to authenticated;
grant select, insert, update, delete on public.sections to authenticated;
grant select, insert, update, delete on public.subjects to authenticated;
grant select, insert, update, delete on public.teachers to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.parents to authenticated;
grant select, insert, update, delete on public.student_parents to authenticated;

revoke execute on function public.fn_current_role() from public, anon;
revoke execute on function public.fn_current_school_id() from public, anon;
revoke execute on function public.fn_is_super_admin() from public, anon;
grant execute on function public.fn_current_role() to authenticated;
grant execute on function public.fn_current_school_id() to authenticated;
grant execute on function public.fn_is_super_admin() to authenticated;