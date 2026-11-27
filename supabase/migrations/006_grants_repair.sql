-- Week 6.1: Repair missing API privileges (GRANTs) for PostgREST roles
-- Symptom fixed: "permission denied for table places" / "permission denied for table parking_lots"
-- Cause: migrations 001–005 created tables, policies and RPCs but never granted
--        privileges to the PostgREST roles (anon / authenticated / service_role).
-- Safe to run multiple times (GRANT / ALTER DEFAULT PRIVILEGES are idempotent).

begin;

-- 1. Schema access
grant usage on schema public to anon, authenticated, service_role;

-- 2. Enum type used by RPC return signatures
do $$
begin
  if exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where t.typname = 'accessibility_tier' and n.nspname = 'public') then
    execute 'grant usage on type public.accessibility_tier to anon, authenticated, service_role';
  end if;
  if exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where t.typname = 'user_role' and n.nspname = 'public') then
    execute 'grant usage on type public.user_role to anon, authenticated, service_role';
  end if;
  if exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where t.typname = 'preferred_mode' and n.nspname = 'public') then
    execute 'grant usage on type public.preferred_mode to anon, authenticated, service_role';
  end if;
end
$$;

-- 3. Public read tables (RLS policies still filter rows)
grant select on public.places to anon, authenticated;
grant select on public.parking_lots to anon, authenticated;

-- 4. Authenticated writes (guarded by RLS policies from 001 / 004 / 005)
grant select, insert, update on public.accessibility_reports to authenticated;
grant select, insert, update on public.users to authenticated;
grant select, insert, update on public.kids_badges to authenticated;

-- Moderators/admins update places; regular users are blocked by the RLS policy.
grant update on public.places to authenticated;

-- Parking occupancy updates (policy "Authenticated users can update parking_lots occupancy")
grant update on public.parking_lots to authenticated;

-- 5. Spatial RPC functions
grant execute on function public.find_nearby_places(double precision, double precision, integer, text)
  to anon, authenticated, service_role;
grant execute on function public.find_nearby_parking(double precision, double precision, integer, integer)
  to anon, authenticated, service_role;

-- 6. service_role is server-only and needs full access for admin routes
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all routines in schema public to service_role;

-- 7. Future objects created by this role inherit the same privileges
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

commit;

-- Refresh PostgREST schema/privilege cache
notify pgrst, 'reload schema';
