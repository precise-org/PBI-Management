-- ProcessCap — Supabase schema, migration 1: per-user auth (profiles) + Organization
-- Chart tables (org_levels/org_nodes), replacing <BU>/org-data.js + org-overrides.js.
--
-- Run this ONCE in the Supabase SQL Editor (Dashboard → SQL Editor → New query →
-- paste this whole file → Run) on a brand-new project, before running
-- supabase/seed/org_chart_seed.sql.
--
-- ห้ามรันซ้ำโดยไม่ตรวจสอบก่อน — สคริปต์นี้ไม่ได้ทำเป็น idempotent (ไม่มี IF NOT EXISTS)
-- เพราะออกแบบมาให้รันครั้งเดียวตอนตั้งโปรเจกต์ใหม่เท่านั้น

-- ---------- profiles: one row per Supabase Auth user; role is the ONLY thing that
-- grants write access anywhere in this app (both this migration's tables and, via
-- the git-write Edge Function, Process flow's git-based overrides.js) ----------

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text check (role in ('admin', 'editor')),  -- NULL = no access at all (fail-closed default)
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ผู้ใช้เห็นได้แค่แถวของตัวเอง — ไม่มี insert/update/delete policy ให้ authenticated เลย
-- สักอัน เพราะการเปลี่ยน role ต้องทำผ่าน Supabase Dashboard (service role, ข้าม RLS)
-- เท่านั้น กันไม่ให้ editor ยกระดับสิทธิ์ตัวเองได้โดยเด็ดขาด
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (user_id = auth.uid());

-- สมัคร/ถูกสร้างบัญชีใหม่ → มี profiles row ทันทีแต่ role เป็น NULL (ยังทำอะไรไม่ได้)
-- จนกว่า admin จะไปตั้งค่าเองใน Table Editor
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, role) values (new.id, null);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- org_levels / org_nodes: replaces <BU>/org-data.js + org-overrides.js ----------
-- คีย์ผสม (bu, id) เพราะ id อย่าง 'lvl-top'/'org-rd' ไม่ได้ unique ข้าม BU (BU101 กับ
-- BU102 ต่างก็มี node ชื่อ 'org-rd' ของตัวเอง)

create table public.org_levels (
  bu    text not null,
  id    text not null,
  label text not null,
  seq   int  not null,  -- ตำแหน่งในลิสต์ levels (แทนที่ index ของ array เดิม)
  primary key (bu, id)
);

create table public.org_nodes (
  bu        text not null,
  id        text not null,
  level_id  text not null,
  parent_id text,        -- NULL เฉพาะ node ราก (levels[0], มีได้แค่ 1 ตัวต่อ BU)
  title     text,
  owner     text,
  detail    text,
  "order"   int not null default 0,
  stages    jsonb not null default '[]',  -- array ของ STAGE_DETAILS id ที่เกี่ยวข้อง (ผัง Process)
  primary key (bu, id),
  foreign key (bu, level_id) references public.org_levels(bu, id) on delete restrict,
  -- deferrable: ข้อมูลจริงไม่ได้เรียง parent มาก่อน child เสมอ (ดูตัวอย่างใน
  -- org_chart_seed.sql — 'org-lab' อ้าง parent 'org-ykch56' ที่มาทีหลังในลิสต์) การ
  -- defer ไปเช็คตอนจบ transaction ทำให้ insert ทั้งก้อนผ่านได้โดยไม่ต้อง topological
  -- sort เองฝั่ง client ก่อน
  foreign key (bu, parent_id) references public.org_nodes(bu, id)
    on delete restrict deferrable initially deferred
);

alter table public.org_levels enable row level security;
alter table public.org_nodes  enable row level security;

-- อ่านได้ทุกคน (ไม่ต้องล็อกอิน) — ตรงกับพฤติกรรมเดิมที่ใครก็ดูผังได้
create policy org_levels_read on public.org_levels for select using (true);
create policy org_nodes_read  on public.org_nodes  for select using (true);

-- เขียนได้เฉพาะคนที่ login แล้วและมี role เป็น admin หรือ editor เท่านั้น
create policy org_levels_write on public.org_levels
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

create policy org_nodes_write on public.org_nodes
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

-- ---------- publish_org_chart: เขียนทับทั้งผังของ BU เดียวในทีเดียว (full snapshot,
-- ไม่ใช่ diff — ตรงกับพฤติกรรมเดิมของ org-overrides.js ทุกประการ) ----------
--
-- security invoker (ไม่ใช่ definer) โดยตั้งใจ: DELETE/INSERT ข้างในรันด้วยสิทธิ์ของ
-- ผู้เรียกเอง จึงโดน org_levels_write/org_nodes_write บังคับใช้ให้อัตโนมัติ — ไม่ต้อง
-- เช็ค role ซ้ำเองในฟังก์ชัน ถ้าคนเรียกไม่มีสิทธิ์ DELETE จะไม่ลบอะไรเลย (RLS กรองทิ้ง)
-- แล้ว INSERT จะ fail ทันทีด้วย row-level security violation ทำให้ทั้ง transaction
-- rollback ไม่มีอะไรถูกเขียนค้างครึ่งๆ กลางๆ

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
end;
$$;

revoke all on function public.publish_org_chart from public;
grant execute on function public.publish_org_chart to authenticated;
