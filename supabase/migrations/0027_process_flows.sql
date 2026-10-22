-- 0027_process_flows.sql — ผังกระบวนการหลายผังต่อ BU (แท็บผัง + ปุ่ม "+ เพิ่มผังกระบวนการ")
--
-- เดิม process_roles.dept ถูกจำกัดไว้แค่ rd/prod/main/c1/c2/c3 (0005) และรายชื่อผัง/ชื่อที่แสดงอยู่ในโค้ด
-- (PROCESS_DEPTS ใน flow-engine.js) — ตอนนี้ผู้ใช้เพิ่ม/เปลี่ยนชื่อ/ลบผังเองได้จากหน้าเว็บ จึงต้องมีตารางเก็บ
-- รายชื่อผังของแต่ละ BU:
--   process_flows (bu, key, label, seq, first_step) — key = ค่าที่ process_roles.dept ชี้ถึง
--   (main/c1/c2/c3 ของเดิม หรือ f-xxxxxx ที่หน้าเว็บสร้าง), first_step = เลขขั้นแรกของผัง (Cycle = 6)
-- publish_process รับพารามิเตอร์ที่ 6 p_flows (default null = ไม่แตะตารางนี้ — โค้ดหน้าเว็บรุ่นเก่าที่ส่งแค่ 5 ตัว
-- ยังบันทึกได้) — ลบผัง = ลบบทบาท/กล่อง/เส้นของผังนั้นในหน่วยความจำแล้วบันทึกทั้งก้อนแบบเดิม
-- รันซ้ำได้

create table if not exists public.process_flows (
  bu         text not null,
  key        text not null check (key ~ '^[a-z0-9_-]{1,40}$'),
  label      text not null check (length(btrim(label)) between 1 and 80),
  seq        int  not null default 0,
  first_step int  not null default 1 check (first_step between 1 and 99),
  primary key (bu, key)
);

alter table public.process_flows enable row level security;
drop policy if exists process_flows_read on public.process_flows;
create policy process_flows_read on public.process_flows for select using (true);
drop policy if exists process_flows_write on public.process_flows;
create policy process_flows_write on public.process_flows for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

-- Supabase ไม่ grant ตารางใหม่ให้ API role อัตโนมัติแล้ว (ตั้งแต่ 30 ต.ค. 2026) — grant เองชัดเจน
grant select on public.process_flows to anon, authenticated;
grant insert, update, delete on public.process_flows to authenticated;

-- dept ไม่จำกัดแค่ 6 ค่าแล้ว — รูปแบบเดียวกับ process_flows.key
alter table public.process_roles drop constraint if exists process_roles_dept_check;
alter table public.process_roles add constraint process_roles_dept_check check (dept ~ '^[a-z0-9_-]{1,40}$');

-- ผังที่มีอยู่แล้ว (ตามข้อมูลจริง ณ วันที่สร้าง) — ชื่อเดิมที่โค้ดเคยแสดง
insert into public.process_flows (bu, key, label, seq, first_step)
select r.bu, r.dept,
       case r.dept when 'main' then case when exists (select 1 from public.process_roles x where x.bu = r.bu and x.dept = 'c1')
                                         then 'Main Process (C0)' else 'Main Process' end
                   when 'c1' then 'Cycle 1' when 'c2' then 'Cycle 2' when 'c3' then 'Cycle 3'
                   when 'rd' then 'R&D Process' when 'prod' then 'Production Process' else r.dept end,
       case r.dept when 'main' then 0 when 'c1' then 1 when 'c2' then 2 when 'c3' then 3 else 9 end,
       case when r.dept in ('c1', 'c2', 'c3') then 6 else 1 end
from (select distinct bu, dept from public.process_roles) r
on conflict (bu, key) do nothing;

drop function if exists public.publish_process(text, jsonb, jsonb, jsonb, jsonb);
create or replace function public.publish_process(
  p_bu text, p_roles jsonb, p_zones jsonb, p_nodes jsonb, p_connections jsonb, p_flows jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  delete from process_connections where bu = p_bu;
  delete from process_nodes       where bu = p_bu;
  delete from process_zones       where bu = p_bu;
  delete from process_roles       where bu = p_bu;
  if p_flows is not null then
    delete from process_flows where bu = p_bu;
    insert into process_flows (bu, key, label, seq, first_step)
    select p_bu, x.key, x.label, coalesce(x.seq, 0), coalesce(x.first_step, 1)
    from jsonb_to_recordset(p_flows) as x(key text, label text, seq int, first_step int);
  end if;
  insert into process_roles (bu, id, dept, name, tag, seq)
  select p_bu, x.id, x.dept, x.name, x.tag, x.seq
  from jsonb_to_recordset(p_roles) as x(id text, dept text, name text, tag text, seq int);
  insert into process_zones (bu, id, label, seq)
  select p_bu, x.id, x.label, x.seq
  from jsonb_to_recordset(p_zones) as x(id text, label text, seq int);
  insert into process_nodes (bu, id, role_id, zone_id, row_order, slot, step_label, shape, title, meta_text, detail_overrides)
  select p_bu, x.id, x.role_id, x.zone_id, x.row_order, coalesce(x.slot, 0), x.step_label,
         coalesce(x.shape, 'process'), x.title, x.meta_text, x.detail_overrides
  from jsonb_to_recordset(p_nodes)
    as x(id text, role_id text, zone_id text, row_order int, slot int, step_label text,
         shape text, title text, meta_text text, detail_overrides jsonb);
  insert into process_connections (bu, id, from_node_id, to_node_id, label, route, label_dx)
  select p_bu, x.id, x.from_node_id, x.to_node_id, x.label, x.route, x.label_dx
  from jsonb_to_recordset(p_connections)
    as x(id text, from_node_id text, to_node_id text, label text, route text, label_dx numeric);
  insert into process_meta (bu, updated_at) values (p_bu, now())
  on conflict (bu) do update set updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.publish_process(text, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.publish_process(text, jsonb, jsonb, jsonb, jsonb, jsonb) to authenticated;
