-- 0004_org_meta.sql — วันที่ "อัพเดตล่าสุด" ของผัง Organization (ป้ายมุมขวาบนของหน้า)
--
-- รันครั้งเดียวใน Supabase SQL Editor หลัง 0001–0003 (project เดิม ไม่ต้องสร้างใหม่)
-- ปลอดภัยที่จะรันซ้ำ (create ... if not exists / create or replace / drop policy if exists)
--
-- org_levels/org_nodes ไม่มีคอลัมน์เวลาเลย จึงเพิ่มตาราง org_meta (1 แถวต่อ bu) แบบเดียวกับ
-- process_meta แล้วให้ publish_org_chart บันทึกเวลาทุกครั้งที่กด "บันทึก" — ก่อนรันไฟล์นี้หน้าเว็บ
-- แค่ซ่อนป้าย "อัพเดตล่าสุด" ไว้เฉยๆ ส่วนอื่นทำงานปกติ

create table if not exists public.org_meta (
  bu         text primary key,
  updated_at timestamptz not null default now()
);

alter table public.org_meta enable row level security;

drop policy if exists org_meta_read on public.org_meta;
create policy org_meta_read on public.org_meta for select using (true);

drop policy if exists org_meta_write on public.org_meta;
create policy org_meta_write on public.org_meta
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

-- เหมือน 0001 ทุกบรรทัด + upsert org_meta ท้ายฟังก์ชัน (security invoker เหมือนเดิม — upsert นี้
-- จึงโดน org_meta_write บังคับสิทธิ์เองเหมือนตารางอื่น)
create or replace function public.publish_org_chart(p_bu text, p_levels jsonb, p_nodes jsonb)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  delete from org_nodes  where bu = p_bu;
  delete from org_levels where bu = p_bu;

  insert into org_levels (bu, id, label, seq)
  select p_bu, x.id, x.label, x.seq
  from jsonb_to_recordset(p_levels) as x(id text, label text, seq int);

  insert into org_nodes (bu, id, level_id, parent_id, title, owner, detail, "order", stages)
  select p_bu, x.id, x.level_id, x.parent_id, x.title, x.owner, x.detail, x."order",
         coalesce(x.stages, '[]'::jsonb)
  from jsonb_to_recordset(p_nodes)
    as x(id text, level_id text, parent_id text, title text, owner text, detail text,
         "order" int, stages jsonb);

  insert into org_meta (bu, updated_at) values (p_bu, now())
  on conflict (bu) do update set updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.publish_org_chart from public;
grant execute on function public.publish_org_chart to authenticated;

-- ตั้งค่าเริ่มต้นให้ BU ที่มีผังอยู่แล้ว (ใช้เวลาที่รันไฟล์นี้) ป้ายจะได้ขึ้นทันทีไม่ต้องรอ publish ครั้งแรก
insert into public.org_meta (bu)
select distinct bu from public.org_levels
on conflict (bu) do nothing;
