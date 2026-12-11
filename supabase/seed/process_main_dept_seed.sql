-- Seeds BU102's new 'main' dept (Main Process) with the same 19 boxes (17 numbered steps, 10
-- split into A/B, plus start/end) that were previously only ever *computed* on the fly by
-- deduplicating+bridging the R&D/Production rows for display. Now that Main Process is a
-- first-class, independently editable process (see 0003_process_main_dept.sql), these need to
-- be real rows of their own — titles/meta/order transcribed exactly from today's R&D-side rows
-- (via stripping the "[สาย R&D]"/"[R&D]" suffix), not re-typed from memory. Run this once, after
-- 0003_process_main_dept.sql, in the same Supabase project already used for Org Chart/Process.
--
-- Safe to re-run: deletes only this BU's 'main'-dept role/nodes/connections first.
begin;

delete from process_connections
  where bu = 'BU102' and from_node_id like 'node-main-%';
delete from process_nodes
  where bu = 'BU102' and role_id = 'lane-main';
delete from process_roles
  where bu = 'BU102' and id = 'lane-main';

insert into process_roles (bu, id, dept, name, tag, seq) values
  ('BU102', 'lane-main', 'main', 'กระบวนการหลัก', null, 0);

insert into process_nodes (bu, id, role_id, zone_id, row_order, slot, step_label, shape, title, meta_text, detail_overrides) values
  ('BU102', 'node-main-start',    'lane-main', 'lab',   0, 0, null,        'terminator', 'เริ่มต้น: มีความต้องการขยายพันธุ์ไผ่', null,                       null),
  ('BU102', 'node-main-stage1',   'lane-main', 'lab',   1, 0, 'ขั้นที่ 1', 'process',    'ตัดชิ้นส่วนไผ่ใส่ขวด',               '45 วัน · M2 · 4oz',        null),
  ('BU102', 'node-main-stage2',   'lane-main', 'lab',   2, 0, 'ขั้นที่ 2', 'process',    'เปลี่ยนอาหาร ครั้งที่ 1',            '30 วัน · M2 · 8oz',        null),
  ('BU102', 'node-main-stage3',   'lane-main', 'lab',   3, 0, 'ขั้นที่ 3', 'process',    'เปลี่ยนอาหาร ครั้งที่ 2',            '30 วัน · M2 · 8oz',        null),
  ('BU102', 'node-main-stage4',   'lane-main', 'lab',   4, 0, 'ขั้นที่ 4', 'process',    'เปลี่ยนอาหาร ครั้งที่ 3',            '30 วัน · M28 · 8oz',       null),
  ('BU102', 'node-main-stage5',   'lane-main', 'lab',   5, 0, 'ขั้นที่ 5', 'process',    'Sub-culture #1',                     '21 วัน · M28 · 8oz',       null),
  ('BU102', 'node-main-stage6',   'lane-main', 'lab',   6, 0, 'ขั้นที่ 6', 'process',    'Sub-culture #2',                     '21 วัน · M28 · 12oz',      null),
  ('BU102', 'node-main-stage7',   'lane-main', 'lab',   7, 0, 'ขั้นที่ 7', 'process',    'Sub-culture #3',                     '21 วัน · M28 · 12oz',      null),
  ('BU102', 'node-main-stage8',   'lane-main', 'lab',   8, 0, 'ขั้นที่ 8', 'process',    'Sub-culture #4',                     '21 วัน · M28 · 12oz',      null),
  ('BU102', 'node-main-stage9',   'lane-main', 'lab',   9, 0, 'ขั้นที่ 9', 'process',    'Sub-culture #5',                     '21 วัน · M28 · 12oz',      null),
  ('BU102', 'node-main-10a',      'lane-main', 'lab',  10, 0, 'ขั้นที่ 10','process',    'คัดแม่พันธุ์',                       '21 วัน · M28 · 12oz',      null),
  ('BU102', 'node-main-10b',      'lane-main', 'lab',  10, 1, 'ขั้นที่ 10','process',    'เร่งราก (Rooting)',                  '45 วัน · M31 · 12oz',      null),
  ('BU102', 'node-main-hard-11',  'lane-main', 'field', 0, 0, 'ขั้นที่ 11','process',    'ปรับอุณหภูมิ เตรียม Hardening',      '1 วัน',                    null),
  ('BU102', 'node-main-hard-12',  'lane-main', 'field', 1, 0, 'ขั้นที่ 12','process',    'ล้างราก + แช่ยากันเชื้อรา',          '1 วัน',                    null),
  ('BU102', 'node-main-hard-13',  'lane-main', 'field', 2, 0, 'ขั้นที่ 13','process',    'Hardening ลงตะกร้า',                 '45 วัน · แกลบดำ+ทราย',     null),
  ('BU102', 'node-main-stage14',  'lane-main', 'field', 3, 0, 'ขั้นที่ 14','process',    'ย้ายลงถุง 3 นิ้ว',                   '75 วัน · แกลบดำ+ทราย',     null),
  ('BU102', 'node-main-stage15',  'lane-main', 'field', 4, 0, 'ขั้นที่ 15','process',    'เปลี่ยนถุง 7 นิ้ว ออกกลางแจ้ง',      '120 วัน · ดินสูตร 3',       null),
  ('BU102', 'node-main-stage16',  'lane-main', 'field', 5, 0, 'ขั้นที่ 16','process',    'เลี้ยงจนสูง 100 ซม.',                'พร้อมส่งมอบเพื่อปลูก',     null),
  ('BU102', 'node-main-end',      'lane-main', 'field', 6, 0, null,        'terminator', 'ส่งมอบกล้าไผ่เพื่อปลูก',             null,                       null);

insert into process_connections (bu, id, from_node_id, to_node_id, label, route, label_dx) values
  ('BU102', 'conn-main-01', 'node-main-start',   'node-main-stage1',  null, null, null),
  ('BU102', 'conn-main-02', 'node-main-stage1',  'node-main-stage2',  null, null, null),
  ('BU102', 'conn-main-03', 'node-main-stage2',  'node-main-stage3',  null, null, null),
  ('BU102', 'conn-main-04', 'node-main-stage3',  'node-main-stage4',  null, null, null),
  ('BU102', 'conn-main-05', 'node-main-stage4',  'node-main-stage5',  null, null, null),
  ('BU102', 'conn-main-06', 'node-main-stage5',  'node-main-stage6',  null, null, null),
  ('BU102', 'conn-main-07', 'node-main-stage6',  'node-main-stage7',  null, null, null),
  ('BU102', 'conn-main-08', 'node-main-stage7',  'node-main-stage8',  null, null, null),
  ('BU102', 'conn-main-09', 'node-main-stage8',  'node-main-stage9',  null, null, null),
  ('BU102', 'conn-main-10', 'node-main-stage9',  'node-main-10a',     null, null, null),
  ('BU102', 'conn-main-11', 'node-main-stage9',  'node-main-10b',     null, null, null),
  ('BU102', 'conn-main-12', 'node-main-10b',     'node-main-hard-11', null, null, null),
  ('BU102', 'conn-main-13', 'node-main-hard-11', 'node-main-hard-12', null, null, null),
  ('BU102', 'conn-main-14', 'node-main-hard-12', 'node-main-hard-13', null, null, null),
  ('BU102', 'conn-main-15', 'node-main-hard-13', 'node-main-stage14', null, null, null),
  ('BU102', 'conn-main-16', 'node-main-stage14', 'node-main-stage15', null, null, null),
  ('BU102', 'conn-main-17', 'node-main-stage15', 'node-main-stage16', null, null, null),
  ('BU102', 'conn-main-18', 'node-main-stage16', 'node-main-end',     null, null, null);

insert into process_meta (bu, updated_at) values ('BU102', now())
  on conflict (bu) do update set updated_at = excluded.updated_at;

commit;
