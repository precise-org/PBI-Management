-- Widen process_roles.dept for the three mother-stock loop processes, Cycle 1/2/3 ('c1','c2',
-- 'c3') — each is a process of its own (own Roles/boxes/lines) next to Main Process, per the
-- production-plan workbook Process_LAB_R6 (tabs 16-ตอนC1…C3). 'rd'/'prod' stay allowed so an
-- older site backup (which still holds the retired R&D/Production processes) can be restored.
-- Run once in the Supabase SQL Editor (same project as 0001–0004), then
-- seed/process_cycles_seed.sql.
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
  add constraint process_roles_dept_check check (dept in ('rd', 'prod', 'main', 'c1', 'c2', 'c3'));
