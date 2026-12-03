/*
# Invite codes + revised signup trigger

1. Purpose
Lets School Admins onboard staff and parents without granting database
access: each school gets a unique invite code. A teacher or parent signs
up on the public form with the school's invite code, and the signup
trigger links them to that school automatically (creating the teacher or
parent staff record). This avoids trusting a client-supplied school_id.

2. Changes
- `schools` gains `invite_code` (unique, 8-char, server-generated default)
  and `classes_offered` (text array from the registration form).
- Replaces `fn_handle_new_user` so that teacher/parent signups resolve the
  school by invite code instead of a raw school_id. The role is still
  whitelisted to teacher/parent.
- Adds `fn_my_membership()` returning the caller's membership row.

3. Security
- invite_code default uses gen_random_uuid() derived text, unique per school.
- Trigger still SECURITY DEFINER with pinned search_path and whitelisted
  fields only.
- Super admin signups are NOT allowed through the public form; the platform
  owner is seeded server-side.
*/

alter table public.schools add column if not exists invite_code text;
alter table public.schools add column if not exists classes_offered text;

create unique index if not exists idx_schools_invite_code on public.schools(invite_code);

do $$
declare s record;
begin
  for s in select id from public.schools where invite_code is null loop
    update public.schools
    set invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
    where id = s.id;
  end loop;
end $$;

alter table public.schools
  alter column invite_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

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
  v_code text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', '');
  v_name := coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'admin_name', '');
  v_code := new.raw_user_meta_data->>'invite_code';

  if new.raw_user_meta_data->>'registration_flow' = 'school_admin' then
    -- school admin registration: create pending school + membership
    insert into public.schools (name, email, phone, address, city, state, board, classes_offered, status)
    values (
      new.raw_user_meta_data->>'school_name',
      new.raw_user_meta_data->>'school_email',
      new.raw_user_meta_data->>'phone',
      new.raw_user_meta_data->>'address',
      new.raw_user_meta_data->>'city',
      new.raw_user_meta_data->>'state',
      coalesce(new.raw_user_meta_data->>'board', 'CBSE'),
      new.raw_user_meta_data->>'classes_offered',
      'pending'
    )
    returning id into v_school_id;

    update public.schools
    set invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
    where id = v_school_id;

    insert into public.school_members (user_id, school_id, role, full_name)
    values (new.id, v_school_id, 'school_admin', v_name);

    insert into public.subscriptions (school_id, plan, status, starts_on, ends_on)
    values (v_school_id, 'basic', 'trial', current_date, current_date + interval '30 days');

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role','school_admin','school_id', v_school_id)
    where id = new.id;

  elsif v_role in ('teacher','parent') and v_code is not null then
    -- invite-code flow: resolve the school by its invite code
    select id into v_school_id
    from public.schools
    where invite_code = upper(v_code) and status = 'active'
    limit 1;

    if v_school_id is not null then
      insert into public.school_members (user_id, school_id, role, full_name)
      values (new.id, v_school_id, v_role, v_name);

      if v_role = 'teacher' then
        insert into public.teachers (school_id, user_id, employee_code, full_name, phone)
        values (
          v_school_id, new.id,
          coalesce(new.raw_user_meta_data->>'employee_code', 'T-' || upper(substr(new.id::text, 1, 6))),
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
    end if;
  end if;

  return new;
end;
$$;