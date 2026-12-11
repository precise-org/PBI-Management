-- ProcessCap — Supabase schema, migration 2: Process flow (BU102's swimlane diagram),
-- replacing <BU>/overrides.js + the static-HTML-diff editor in flow-engine.js.
--
-- Run this ONCE in the Supabase SQL Editor (same project already set up for
-- 0001_org_chart.sql — no new project needed), before running
-- supabase/seed/process_flow_seed.sql.
--
-- ห้ามรันซ้ำโดยไม่ตรวจสอบก่อน — สคริปต์นี้ไม่ได้ทำเป็น idempotent (ไม่มี IF NOT EXISTS)
-- เพราะออกแบบมาให้รันครั้งเดียวตอนตั้งโปรเจกต์ใหม่เท่านั้น เหมือน 0001_org_chart.sql
--
-- reuses public.profiles (role gate) and the public-read/authenticated-admin-or-editor-
-- write RLS pattern from 0001_org_chart.sql — not recreated here.

-- ---------- process_roles: lanes (columns) of the swimlane, one per "Role" ----------
-- dept is immutable after creation (no UI ever changes it) — a role's lane always sits
-- within its own department's contiguous block of columns, ordered by seq

create table public.process_roles (
  bu   text not null,
  id   text not null,
  dept text not null check (dept in ('rd', 'prod')),
  name text not null,
  tag  text,             -- small badge under the name, e.g. "IN-LAB" — NULL = no badge
  seq  int  not null,    -- column order within its dept block
  primary key (bu, id)
);

-- ---------- process_zones: full-width Section bands (e.g. "ในห้อง LAB") ----------
-- seq is display order top-to-bottom; a zone with zero nodes still renders (an empty
-- band with a placeholder), since zones are their own table, never derived from nodes

create table public.process_zones (
  bu    text not null,
  id    text not null,
  label text not null,
  seq   int  not null,
  primary key (bu, id)
);

-- ---------- process_nodes: the boxes themselves ----------
-- row_order is LOCAL to its zone (not a global row number) — Zone A's rows are
-- independently 0,1,2,... and Zone B's rows are independently 0,1,2,... This is the
-- fix for a real gap an earlier draft of this schema had: deriving a zone's row-range
-- from the min/max row_order of whichever nodes reference it has no answer for an
-- empty zone, and nothing would stop the R&D node and the Production node for "the
-- same step" from independently ending up with different zone_id values (a picker bug
-- or bad seed row) — something the OLD grid-row-based system could never produce,
-- since it computes zone from an absolute row number, so two nodes at the same row are
-- trivially the same zone. Scoping row_order per zone and rendering as a nested loop
-- (iterate zones by seq, then each zone's nodes by row_order) restores that guarantee:
-- the add/move dialog's row-picker returns one flat list of anchors that are each
-- inherently "a row in a zone" — placing a node at an anchor copies BOTH zone_id and
-- row_order together as one atomic pair, so two nodes sharing an anchor are
-- consistent by construction, never independently drifting apart.
--
-- slot (0 or 1) only matters for a "step-pair" cell: two nodes sharing
-- (role_id, zone_id, row_order), stacked vertically in one grid cell (e.g. the
-- "10A / 10B" pair). The unique constraint below turns a picker bug or bad seed row
-- into a loud publish failure instead of one node silently overlapping/hiding another.
--
-- No "custom" flag: with the old diff/tombstone model gone, any node — built-in or
-- user-added — can be freely deleted, so there is nothing to branch on. Whether a node
-- has rich documentation (formula/equipment/lab steps/doc/control) is simply whether
-- STAGE_DETAILS (a separate, untouched static JS file — see BU102/stage-details.js)
-- has an entry for its id, not a column here at all.
--
-- detail_overrides (jsonb, null by default) is the one field that corrects a real gap
-- found while implementing: the "แก้ไขข้อมูล" kebab menu item lets an editor override
-- ANY of a box's rich documentation fields (formula/equipment/lab steps/doc/control/
-- dayStart/duration/etc — the full STAGE_DETAILS shape), not just its title/meta/shape,
-- for BOTH built-in and custom nodes. Today this whole edited record is stored under
-- stageEdits[nodeId] in the overrides.js diff; here it is simply this column, holding
-- a full replacement STAGE_DETAILS-shaped object when set. Reading a node's rich detail
-- is `detail_overrides` if present, else STAGE_DETAILS[id], else nothing — title and
-- meta_text below stay the always-current source of truth for the box's own visible
-- label regardless (the edit form still shows/saves them together in one dialog
-- client-side, they just land in different columns here).

create table public.process_nodes (
  bu              text not null,
  id              text not null,
  role_id         text not null,
  zone_id         text not null,
  row_order       int  not null,
  slot            int  not null default 0,
  step_label      text,        -- free display text (e.g. "9", "10A") — cosmetic only, does not affect layout
  shape           text not null default 'process' check (shape in ('process', 'decision', 'terminator')),
  title           text not null,
  meta_text       text,
  detail_overrides jsonb,
  primary key (bu, id),
  foreign key (bu, role_id) references public.process_roles(bu, id)
    on delete restrict deferrable initially deferred,
  foreign key (bu, zone_id) references public.process_zones(bu, id)
    on delete restrict deferrable initially deferred,
  unique (bu, zone_id, role_id, row_order, slot)
);

-- ---------- process_connections: arrows between boxes ----------
-- route/label_dx are hand-tuned visual routing hints used only by a handful of the
-- ORIGINAL built-in connections (route the line around other boxes, or start it
-- earlier) — NULL for everything else, meaning "default bezier routing". No UI ever
-- sets these; if a hand-tuned connection is ever edited or deleted+recreated through
-- the UI, its routing hint is gone for good short of manual SQL — an accepted, stated
-- limitation, not a bug.

create table public.process_connections (
  bu           text not null,
  id           text not null,
  from_node_id text not null,
  to_node_id   text not null,
  label        text,
  route        text check (route in ('left', 'right', 'early')),
  label_dx     numeric,
  primary key (bu, id),
  foreign key (bu, from_node_id) references public.process_nodes(bu, id)
    on delete restrict deferrable initially deferred,
  foreign key (bu, to_node_id) references public.process_nodes(bu, id)
    on delete restrict deferrable initially deferred
);

-- ---------- process_meta: one row per bu, bumped inside publish_process ----------
-- Realtime subscribes to just this table instead of all 4 above, so one publish fires
-- exactly one refetch-and-render on other open tabs instead of up to 4 near-
-- simultaneous change events racing each other for the same refresh.

create table public.process_meta (
  bu         text primary key,
  updated_at timestamptz not null default now()
);

alter table public.process_roles       enable row level security;
alter table public.process_zones       enable row level security;
alter table public.process_nodes       enable row level security;
alter table public.process_connections enable row level security;
alter table public.process_meta        enable row level security;

-- อ่านได้ทุกคน (ไม่ต้องล็อกอิน) — ตรงกับพฤติกรรมเดิมที่ใครก็ดูผังได้
create policy process_roles_read       on public.process_roles       for select using (true);
create policy process_zones_read       on public.process_zones       for select using (true);
create policy process_nodes_read       on public.process_nodes       for select using (true);
create policy process_connections_read on public.process_connections for select using (true);
create policy process_meta_read        on public.process_meta        for select using (true);

-- เขียนได้เฉพาะคนที่ login แล้วและมี role เป็น admin หรือ editor เท่านั้น — เหมือน
-- org_levels_write/org_nodes_write ทุกประการ (หนึ่ง policy ต่อหนึ่งตาราง)
create policy process_roles_write on public.process_roles
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

create policy process_zones_write on public.process_zones
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

create policy process_nodes_write on public.process_nodes
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

create policy process_connections_write on public.process_connections
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

create policy process_meta_write on public.process_meta
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ))
  with check (exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.role in ('admin', 'editor')
  ));

-- ---------- publish_process: เขียนทับทั้งผังของ BU เดียวในทีเดียว (full snapshot,
-- ไม่ใช่ diff — เหมือน publish_org_chart ทุกประการ ไม่มีการ replay/tombstone อีกต่อไป) ----------
--
-- security invoker (ไม่ใช่ definer) โดยตั้งใจ — เหตุผลเดียวกับ publish_org_chart:
-- DELETE/INSERT ข้างในรันด้วยสิทธิ์ของผู้เรียกเอง จึงโดน RLS ของทั้ง 5 ตารางบังคับให้
-- อัตโนมัติ ไม่ต้องเช็ค role ซ้ำเองในฟังก์ชัน
--
-- ลบจากตารางลูกไปตารางแม่ (connections → nodes → zones → roles) แล้ว insert กลับจาก
-- แม่ไปลูก (roles → zones → nodes → connections → meta) — ไม่มี self-reference cycle
-- ในกราฟนี้เลย (ต่างจาก org_nodes.parent_id ที่ reference ตัวเองในการ insert ก้อนเดียว)
-- ลำดับนี้จึงพอสำหรับ FK ทุกตัวโดยไม่ต้องรอ deferred check — deferrable ที่ประกาศไว้
-- ข้างบนเป็นแค่ประกันราคาถูกเผื่ออนาคตมีความสัมพันธ์ node-to-node เกิดขึ้นแล้ววนกลับมา
-- เป็นวงจรแบบเดียวกับ org_nodes อีก

create or replace function public.publish_process(
  p_bu text, p_roles jsonb, p_zones jsonb, p_nodes jsonb, p_connections jsonb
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

revoke all on function public.publish_process from public;
grant execute on function public.publish_process to authenticated;
