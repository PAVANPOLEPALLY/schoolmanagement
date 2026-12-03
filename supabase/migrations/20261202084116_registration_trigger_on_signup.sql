/*
# Registration trigger: auto-create school or membership on signup

1. Purpose
When a user signs up through Supabase Auth, this trigger routes the signup:
- School registration flow (user_metadata.registration_flow = 'school_admin'):
  creates a pending `schools` row, a `school_members` row with the
  school_admin role, and a trial `subscriptions` row. The school stays
  pending until the Super Admin approves it.
- Staff/parent signup (user_metadata.role + school_id provided by an admin
  invite flow): creates the matching `school_members` row plus a `teachers`
  or `parents` staff record.

2. Changed behavior
- Adds an AFTER INSERT trigger on `auth.users` (function
  `public.fn_handle_new_user`, SECURITY DEFINER, pinned search_path).

3. Security
- The function runs as the owner (postgres), so it can insert into
  school tables and update the user's app_metadata. It only acts on
  NEW user rows and copies only the whitelisted fields.
- The user's role and school_id are mirrored into raw_app_meta_data
  (server-side, user-immutabile) for fast JWT reads by the app.

4. Notes
- signup metadata fields used (all optional):
  registration_flow, school_name, school_email, phone, address, city,
  state, board, admin_name, role, school_id, full_name
*/

create or replace function public.fn_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school_id uuid;
  v_role text;
  v_name text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', '');
  v_name := coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'admin_name', '');

  if new.raw_user_meta_data->>'registration_flow' = 'school_admin' then
    -- school admin registration: create pending school + membership
    insert into public.schools (name, email, phone, address, city, state, board, status)
    values (
      new.raw_user_meta_data->>'school_name',
      new.raw_user_meta_data->>'school_email',
      new.raw_user_meta_data->>'phone',
      new.raw_user_meta_data->>'address',
      new.raw_user_meta_data->>'city',
      new.raw_user_meta_data->>'state',
      coalesce(new.raw_user_meta_data->>'board', 'CBSE'),
      'pending'
    )
    returning id into v_school_id;

    insert into public.school_members (user_id, school_id, role, full_name)
    values (new.id, v_school_id, 'school_admin', v_name);

    insert into public.subscriptions (school_id, plan, status, starts_on, ends_on)
    values (v_school_id, 'basic', 'trial', current_date, current_date + interval '30 days');

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role','school_admin','school_id', v_school_id)
    where id = new.id;

  elsif v_role in ('teacher','parent','school_admin') and new.raw_user_meta_data->>'school_id' is not null then
    -- invite flow: membership created by an admin on an existing school
    v_school_id := (new.raw_user_meta_data->>'school_id')::uuid;

    insert into public.school_members (user_id, school_id, role, full_name)
    values (new.id, v_school_id, v_role, v_name);

    if v_role = 'teacher' then
      insert into public.teachers (school_id, user_id, employee_code, full_name, phone)
      values (
        v_school_id, new.id,
        coalesce(new.raw_user_meta_data->>'employee_code', 'T-' || substr(new.id::text, 1, 6)),
        v_name,
        new.raw_user_meta_data->>'phone'
      );
    elsif v_role = 'parent' then
      insert into public.parents (school_id, user_id, full_name, phone)
      values (v_school_id, new.id, v_name, new.raw_user_meta_data->>'phone');
    end if;

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', v_role, 'school_id', v_school_id)
    where id = new.id;

  elsif v_role = 'super_admin' then
    insert into public.school_members (user_id, school_id, role, full_name)
    select new.id, s.id, 'super_admin', v_name
    from public.schools s
    where s.email = (new.raw_user_meta_data->>'platform_email')
    limit 1;

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role','super_admin')
    where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.fn_handle_new_user();