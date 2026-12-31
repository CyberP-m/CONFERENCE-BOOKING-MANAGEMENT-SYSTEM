-- Row Level Security policies. Test on a copy of your project first.
-- Existing policies are NOT removed, and permissive policies add together.
create or replace function is_staff() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active is not false);
$$;
create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and active is not false);
$$;

alter table profiles enable row level security;
alter table rooms enable row level security;
alter table clients enable row level security;
alter table bookings enable row level security;
alter table activity_log enable row level security;

create policy "read profiles" on profiles for select to authenticated using (id = auth.uid() or is_staff());
create policy "create own profile" on profiles for insert to authenticated
  with check (id = auth.uid() and role = 'coordinator');
create policy "admin edits profiles" on profiles for update to authenticated using (is_admin()) with check (is_admin());

create policy "staff rooms" on rooms for all to authenticated using (is_staff()) with check (is_staff());
create policy "staff clients" on clients for all to authenticated using (is_staff()) with check (is_staff());
create policy "staff bookings" on bookings for all to authenticated using (is_staff()) with check (is_staff());

create policy "staff read log" on activity_log for select to authenticated using (is_staff());
create policy "staff write log" on activity_log for insert to authenticated with check (is_staff());

-- Table permissions (new Supabase projects don't grant these automatically).
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on profiles, rooms, clients, bookings, activity_log to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
