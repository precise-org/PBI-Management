-- R&D data-entry workbook (BU102_RnD_List_Data.xlsx on SharePoint) -> Supabase.
-- The sync (supabase/functions/rnd-excel-sync) reads the whole workbook and replaces every rnd_*
-- data table in one transaction through rnd_sync_apply(); the workbook stays the single source of
-- truth. Tables are public-read like the rest of the site (the user confirmed the data may be public);
-- nothing is writable by anon/authenticated users — only rnd_sync_apply (service role / owner).

create table if not exists public.rnd_varieties (
  code     text primary key,
  sci_name text not null,
  th_name  text,
  active   boolean not null default true
);

create table if not exists public.rnd_media (
  name  text primary key,
  steps text
);

create table if not exists public.rnd_kpi_targets (
  seq    int primary key,
  kpi    text not null,
  scope  text,
  target text
);

create table if not exists public.rnd_lots (
  lot_id        text primary key,
  variety_code  text not null,
  tissue_type   text not null check (tissue_type in ('กิ่งพันธุ์', 'เมล็ด')),
  start_date    date not null,
  start_bottles int  not null check (start_bottles >= 0),
  start_medium  text,
  source        text,
  recorder      text,
  note          text,
  row_no        int
);

create table if not exists public.rnd_moves (
  id           bigserial primary key,
  lot_id       text not null references public.rnd_lots(lot_id) on delete cascade,
  cycle        text not null default 'C0',
  moved_on     date not null,
  from_step    text,          -- null only for migrated rows whose step the old file didn't record
  to_step      text,
  good_bottles numeric check (good_bottles >= 0),
  new_bottles  numeric check (new_bottles >= 0),
  medium       text,
  recorder     text,
  note         text,
  row_no       int
);

create table if not exists public.rnd_losses (
  id        bigserial primary key,
  lot_id    text not null references public.rnd_lots(lot_id) on delete cascade,
  cycle     text not null default 'C0',
  lost_on   date not null,
  step      text,
  loss_type text not null,
  bottles   numeric not null check (bottles >= 0),
  is_contamination boolean generated always as (loss_type like 'ปนเปื้อน%') stored,
  recorder  text,
  note      text,
  row_no    int
);

create table if not exists public.rnd_ttt (
  id           bigserial primary key,
  lot_id       text not null references public.rnd_lots(lot_id) on delete cascade,
  cycle        text not null default 'C0',
  tested_on    date not null,
  step         text,
  method       text,
  sampled      numeric not null check (sampled >= 0),
  true_to_type numeric not null check (true_to_type >= 0),
  tester       text,
  report_no    text,
  note         text,
  row_no       int
);

create table if not exists public.rnd_rooting (
  id          bigserial primary key,
  lot_id      text not null references public.rnd_lots(lot_id) on delete cascade,
  cycle       text not null default 'C0',
  assessed_on date not null,
  assessed    numeric not null check (assessed >= 0),
  rooted      numeric not null check (rooted >= 0),
  criteria    text,
  assessor    text,
  note        text,
  row_no      int
);

create table if not exists public.rnd_deliveries (
  delivery_no      text not null,
  lot_id           text not null references public.rnd_lots(lot_id) on delete cascade,
  cycle            text not null default 'C0',
  sent_on          date not null,
  from_step        text,
  sent_bottles     numeric not null check (sent_bottles >= 0),
  sender           text,
  status           text not null check (status in ('รอ Production ยืนยันรับ', 'Production รับแล้ว', 'ตีกลับ')),
  received_on      date,
  received_bottles numeric check (received_bottles >= 0),
  receiver         text,
  note             text,
  row_no           int,
  primary key (delivery_no, lot_id)
);

create table if not exists public.rnd_closures (
  lot_id    text primary key references public.rnd_lots(lot_id) on delete cascade,
  closed_on date not null,
  last_step text,
  result    text not null,
  remaining numeric,
  approver  text,
  note      text,
  row_no    int
);

-- one row per sync attempt (successful or not) — the Report shows the latest successful one
create table if not exists public.rnd_sync_log (
  id       bigserial primary key,
  ran_at   timestamptz not null default now(),
  ok       boolean not null,
  trigger  text,               -- 'schedule' | 'manual'
  counts   jsonb,              -- rows loaded per sheet
  issues   jsonb,              -- [{sheet,row,message,level}] rows skipped / warnings
  message  text
);

do $$
declare t text;
begin
  foreach t in array array['rnd_varieties','rnd_media','rnd_kpi_targets','rnd_lots','rnd_moves','rnd_losses',
                           'rnd_ttt','rnd_rooting','rnd_deliveries','rnd_closures','rnd_sync_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select using (true)', t || '_read', t);
  end loop;
end $$;

-- Replace everything with the parsed workbook in one transaction. p = {varieties, media, kpi, lots,
-- moves, losses, ttt, rooting, deliveries, closures, counts, issues, trigger}
create or replace function public.rnd_sync_apply(p jsonb) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
declare log_id bigint;
begin
  delete from rnd_closures; delete from rnd_deliveries; delete from rnd_rooting; delete from rnd_ttt;
  delete from rnd_losses; delete from rnd_moves; delete from rnd_lots;
  delete from rnd_kpi_targets; delete from rnd_media; delete from rnd_varieties;

  insert into rnd_varieties (code, sci_name, th_name, active)
  select code, sci_name, th_name, coalesce(active, true)
  from jsonb_to_recordset(coalesce(p->'varieties', '[]')) as x(code text, sci_name text, th_name text, active boolean);

  insert into rnd_media (name, steps)
  select name, steps from jsonb_to_recordset(coalesce(p->'media', '[]')) as x(name text, steps text);

  insert into rnd_kpi_targets (seq, kpi, scope, target)
  select seq, kpi, scope, target from jsonb_to_recordset(coalesce(p->'kpi', '[]')) as x(seq int, kpi text, scope text, target text);

  insert into rnd_lots
  select * from jsonb_populate_recordset(null::rnd_lots, coalesce(p->'lots', '[]'));

  insert into rnd_moves (lot_id, cycle, moved_on, from_step, to_step, good_bottles, new_bottles, medium, recorder, note, row_no)
  select lot_id, cycle, moved_on, from_step, to_step, good_bottles, new_bottles, medium, recorder, note, row_no
  from jsonb_populate_recordset(null::rnd_moves, coalesce(p->'moves', '[]'));

  insert into rnd_losses (lot_id, cycle, lost_on, step, loss_type, bottles, recorder, note, row_no)
  select lot_id, cycle, lost_on, step, loss_type, bottles, recorder, note, row_no
  from jsonb_to_recordset(coalesce(p->'losses', '[]')) as x(lot_id text, cycle text, lost_on date, step text,
       loss_type text, bottles numeric, recorder text, note text, row_no int);

  insert into rnd_ttt (lot_id, cycle, tested_on, step, method, sampled, true_to_type, tester, report_no, note, row_no)
  select lot_id, cycle, tested_on, step, method, sampled, true_to_type, tester, report_no, note, row_no
  from jsonb_populate_recordset(null::rnd_ttt, coalesce(p->'ttt', '[]'));

  insert into rnd_rooting (lot_id, cycle, assessed_on, assessed, rooted, criteria, assessor, note, row_no)
  select lot_id, cycle, assessed_on, assessed, rooted, criteria, assessor, note, row_no
  from jsonb_populate_recordset(null::rnd_rooting, coalesce(p->'rooting', '[]'));

  insert into rnd_deliveries
  select * from jsonb_populate_recordset(null::rnd_deliveries, coalesce(p->'deliveries', '[]'));

  insert into rnd_closures
  select * from jsonb_populate_recordset(null::rnd_closures, coalesce(p->'closures', '[]'));

  insert into rnd_sync_log (ok, trigger, counts, issues, message)
  values (true, p->>'trigger', p->'counts', p->'issues', 'ok') returning id into log_id;
  return log_id;
end $$;

-- a failed download/parse still leaves a trace (data tables untouched)
create or replace function public.rnd_sync_fail(p_trigger text, p_message text, p_issues jsonb default null)
returns bigint language sql security definer set search_path = public, pg_temp as $$
  insert into rnd_sync_log (ok, trigger, issues, message) values (false, p_trigger, p_issues, p_message) returning id;
$$;

revoke all on function public.rnd_sync_apply(jsonb) from public, anon, authenticated;
revoke all on function public.rnd_sync_fail(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.rnd_sync_apply(jsonb) to service_role;
grant execute on function public.rnd_sync_fail(text, text, jsonb) to service_role;
