/*
# Platform settings write grants

1. Changes
- Grants INSERT / UPDATE on `platform_settings` to `authenticated`.
- The table's RLS policies already restrict writes to super admins, so this
  only lets the Data API reach the table for those rows.

2. Security
- No policy change; the existing "settings super admin write" policy still
  applies to every write. Non-super-admins still cannot write.
*/

grant insert, update on public.platform_settings to authenticated;
