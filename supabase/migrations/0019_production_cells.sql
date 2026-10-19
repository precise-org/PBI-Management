-- 0019_production_cells.sql — กลุ่มการผลิต (Cell > Flow > Flexible) ของหน้าเว็บหลัก (ผู้ใช้สั่ง 2026-10-19)
--
-- Session เว็บหลักสร้างไฟล์นี้เอง (ผู้ใช้อนุมัติเลข 0019) — แท็บกรอกข้อมูลใช้เลขถัดไป 0020
-- ปลอดภัยที่จะรันซ้ำ (if not exists / create or replace / drop policy if exists / seed on conflict do nothing)
--
-- Cell = กลุ่มขั้นตอนของ Main Process ที่ใช้อุปกรณ์/พื้นที่/คนชุดเดียวกัน (1 ขั้นอยู่ได้ใน 1 Cell)
-- Flow = ลำดับ seq ของ Cell; Flexible = รอบ/ประเภทที่ Cell รองรับ + เวลาปรับเปลี่ยน
-- อ่านได้สาธารณะ เขียนได้เฉพาะผู้มีสิทธิ์ process_edit ของ BU นั้น (เหมือนตาราง process_* — 0011)
-- บันทึกผ่าน publish_process_cells() (security invoker → RLS บังคับเอง) ทั้งก้อนต่อ BU แบบ publish_process

create table if not exists public.process_cells (
  bu             text not null,
  id             text not null,
  seq            int  not null default 0,
  name           text not null,
  steps          text[] not null default '{}',   -- คีย์ขั้นของ Main Process: '1'..'9','10A','10B','11'..
  equipment      jsonb not null default '[]',     -- [{name, kind, qty, note}]
  team           text,
  members        jsonb not null default '[]',     -- [{role, count, shift}]
  capacity_week  numeric,                         -- ขวด / สัปดาห์ (null = ยังไม่มีข้อมูล)
  flex           text[] not null default '{}',    -- main / c1 / c2 / c3 / brance / seed
  changeover_min numeric,                         -- นาที เมื่อสลับประเภท
  note           text,
  primary key (bu, id)
);

create table if not exists public.process_cell_meta (
  bu            text primary key,
  weekly_target numeric,                          -- เป้าหมายส่งมอบ ขวด/สัปดาห์ (ใช้คำนวณภาระงาน)
  updated_at    timestamptz not null default now()
);

alter table public.process_cells     enable row level security;
alter table public.process_cell_meta enable row level security;

drop policy if exists process_cells_read on public.process_cells;
create policy process_cells_read on public.process_cells for select using (true);
drop policy if exists process_cells_write on public.process_cells;
create policy process_cells_write on public.process_cells for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

drop policy if exists process_cell_meta_read on public.process_cell_meta;
create policy process_cell_meta_read on public.process_cell_meta for select using (true);
drop policy if exists process_cell_meta_write on public.process_cell_meta;
create policy process_cell_meta_write on public.process_cell_meta for all to authenticated
  using (public.has_perm('process_edit', bu)) with check (public.has_perm('process_edit', bu));

create or replace function public.publish_process_cells(p_bu text, p_cells jsonb, p_target numeric)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_dup text;
  v_now timestamptz := now();
begin
  -- 1 ขั้นตอนอยู่ได้ใน Cell เดียว
  select s into v_dup
  from jsonb_array_elements(coalesce(p_cells, '[]'::jsonb)) c,
       jsonb_array_elements_text(coalesce(c->'steps', '[]'::jsonb)) s
  group by s having count(*) > 1 limit 1;
  if v_dup is not null then
    raise exception using message = format('ขั้นที่ %s อยู่มากกว่า 1 Cell', v_dup);
  end if;

  delete from process_cells where bu = p_bu;

  insert into process_cells (bu, id, seq, name, steps, equipment, team, members,
                             capacity_week, flex, changeover_min, note)
  select p_bu, x.id, coalesce(x.seq, 0), x.name,
         coalesce((select array_agg(v) from jsonb_array_elements_text(x.steps) v), '{}'),
         coalesce(x.equipment, '[]'::jsonb), x.team, coalesce(x.members, '[]'::jsonb),
         x.capacity_week,
         coalesce((select array_agg(v) from jsonb_array_elements_text(x.flex) v), '{}'),
         x.changeover_min, x.note
  from jsonb_to_recordset(coalesce(p_cells, '[]'::jsonb))
    as x(id text, seq int, name text, steps jsonb, equipment jsonb, team text, members jsonb,
         capacity_week numeric, flex jsonb, changeover_min numeric, note text);

  insert into process_cell_meta (bu, weekly_target, updated_at) values (p_bu, p_target, v_now)
  on conflict (bu) do update set weekly_target = excluded.weekly_target, updated_at = excluded.updated_at;

  return v_now;
end;
$$;

revoke all on function public.publish_process_cells(text, jsonb, numeric) from public;
revoke all on function public.publish_process_cells(text, jsonb, numeric) from anon;
grant execute on function public.publish_process_cells(text, jsonb, numeric) to authenticated;

-- ตั้งต้น BU102: 5 Cell ชื่อ + ขั้นตอน (อุปกรณ์/คน/กำลังผลิต/Flexible เว้นว่างให้ทีมกรอกจริง)
insert into public.process_cells (bu, id, seq, name, steps) values
  ('BU102', 'A', 0, 'เพาะเลี้ยงเริ่มต้น',          array['1','2','3','4']),
  ('BU102', 'B', 1, 'ขยายพันธุ์ Sub-culture',       array['5','6','7','8','9']),
  ('BU102', 'C', 2, 'คัดแม่พันธุ์ & เร่งราก',        array['10A','10B']),
  ('BU102', 'D', 3, 'ปรับสภาพ (Acclimatization)',   array['11','12','13']),
  ('BU102', 'E', 4, 'อนุบาลถุงดำ',                   array['14','15','16'])
on conflict (bu, id) do nothing;

insert into public.process_cell_meta (bu) values ('BU102') on conflict (bu) do nothing;
