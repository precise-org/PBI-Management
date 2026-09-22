-- Widen process_roles.dept to allow a third value, 'main' — Main Process becomes a first-class,
-- independently editable process (its own Roles/boxes/connections), not a derived read-only
-- summary of R&D+Production. Run this once in the Supabase SQL Editor for the project already
-- set up for Org Chart/Process (same one 0001/0002 were run against) — no new project needed.
--
-- Dynamically finds and drops the existing dept check constraint (created inline as
-- `dept text not null check (dept in ('rd','prod'))` in 0002_process_flow.sql, so Postgres
-- auto-named it — this looks it up by definition instead of assuming the exact name, in case
-- it differs from the expected `process_roles_dept_check`) then adds the widened one back.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.process_roles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%dept%'
  loop
    execute format('alter table public.process_roles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.process_roles
  add constraint process_roles_dept_check check (dept in ('rd', 'prod', 'main'));

-- process_nodes/process_connections/process_zones/process_meta and their RLS policies are
-- unchanged — they already key off `bu` + free-text ids, nothing in their schema assumed only
-- two depts existed. publish_process() is also unchanged (it doesn't validate dept itself, the
-- table constraint above does that).
