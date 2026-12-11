-- ProcessCap — one-time seed for BU102's Process flow (supabase/migrations/0002_process_flow.sql)
-- Generated from the live page's own parsed model (see scratchpad/dump_process_state.js),
-- not hand-transcribed — run supabase/seed/process_flow_verify.js against this file + a
-- fresh dump before trusting it. Run ONCE in the Supabase SQL Editor, after 0002_process_flow.sql.

-- ---------- roles (7 lanes, seq = original column number) ----------
insert into public.process_roles (bu, id, dept, name, tag, seq) values
  ('BU102', 'lane-b2', 'rd', 'นักวิจัยเพาะเลี้ยงเนื้อเยื่อ', 'IN-LAB', 2),
  ('BU102', 'lane-b3', 'rd', 'หัวหน้าห้องปฏิบัติการ', 'IN-LAB', 3),
  ('BU102', 'lane-b4', 'rd', 'เจ้าหน้าที่เตรียมกล้า Hardening (R&D)', 'NON-LAB', 4),
  ('BU102', 'lane-b5', 'prod', 'เจ้าหน้าที่ขยายพันธุ์', 'IN-LAB', 5),
  ('BU102', 'lane-b6', 'prod', 'เจ้าหน้าที่เตรียมกล้า Hardening (Production)', 'NON-LAB', 6),
  ('BU102', 'lane-b7', 'prod', 'หัวหน้าแปลงอนุบาล', 'NON-LAB', 7),
  ('BU102', 'lane-b8', 'prod', 'เจ้าหน้าที่แปลงอนุบาล', 'NON-LAB', 8);

-- ---------- zones (2: ในห้อง LAB, นอกห้อง LAB) ----------
insert into public.process_zones (bu, id, label, seq) values
  ('BU102', 'lab', 'ในห้อง LAB', 0),
  ('BU102', 'field', 'นอกห้อง LAB', 1);

-- ---------- nodes (32) — row_order is LOCAL to each zone ----------
insert into public.process_nodes (bu, id, role_id, zone_id, row_order, slot, step_label, shape, title, meta_text, detail_overrides) values
  ('BU102', 'node-start', 'lane-b2', 'lab', 0, 0, null, 'terminator', 'เริ่มต้น: มีความต้องการขยายพันธุ์ไผ่', null, null),
  ('BU102', 'node-stage1', 'lane-b2', 'lab', 1, 0, 'ขั้นที่ 1', 'process', 'ตัดชิ้นส่วนไผ่ใส่ขวด', '45 วัน · M2 · 4oz', null),
  ('BU102', 'node-stage2', 'lane-b2', 'lab', 2, 0, 'ขั้นที่ 2', 'process', 'เปลี่ยนอาหาร ครั้งที่ 1', '30 วัน · M2 · 8oz', null),
  ('BU102', 'node-stage3', 'lane-b2', 'lab', 3, 0, 'ขั้นที่ 3', 'process', 'เปลี่ยนอาหาร ครั้งที่ 2', '30 วัน · M2 · 8oz', null),
  ('BU102', 'node-stage4', 'lane-b2', 'lab', 4, 0, 'ขั้นที่ 4', 'process', 'เปลี่ยนอาหาร ครั้งที่ 3', '30 วัน · M28 · 8oz', null),
  ('BU102', 'node-stage5', 'lane-b2', 'lab', 5, 0, 'ขั้นที่ 5', 'process', 'Sub-culture #1 [สาย R&D]', '21 วัน · M28 · 8oz', null),
  ('BU102', 'node-pd-stage5', 'lane-b5', 'lab', 5, 0, 'ขั้นที่ 5', 'process', 'Sub-culture #1 [สาย Production]', '21 วัน · M28 · 8oz', null),
  ('BU102', 'node-stage6', 'lane-b2', 'lab', 6, 0, 'ขั้นที่ 6', 'process', 'Sub-culture #2 [สาย R&D]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-pd-stage6', 'lane-b5', 'lab', 6, 0, 'ขั้นที่ 6', 'process', 'Sub-culture #2 [สาย Production]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-stage7', 'lane-b2', 'lab', 7, 0, 'ขั้นที่ 7', 'process', 'Sub-culture #3 [สาย R&D]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-pd-stage7', 'lane-b5', 'lab', 7, 0, 'ขั้นที่ 7', 'process', 'Sub-culture #3 [สาย Production]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-stage8', 'lane-b2', 'lab', 8, 0, 'ขั้นที่ 8', 'process', 'Sub-culture #4 [สาย R&D]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-pd-stage8', 'lane-b5', 'lab', 8, 0, 'ขั้นที่ 8', 'process', 'Sub-culture #4 [สาย Production]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-stage9', 'lane-b2', 'lab', 9, 0, 'ขั้นที่ 9', 'process', 'Sub-culture #5 [สาย R&D]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-pd-stage9', 'lane-b5', 'lab', 9, 0, 'ขั้นที่ 9', 'process', 'Sub-culture #5 [สาย Production]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-decision9', 'lane-b2', 'lab', 10, 0, null, 'decision', 'แบ่งผลผลิต Sub-culture #5 (เฉพาะสาย R&D)', '40% R&D · 60% Production', null),
  ('BU102', 'node-rd-split', 'lane-b2', 'lab', 11, 0, null, 'decision', 'แบ่งสาย R&D', '50% 10A · 50% 10B', null),
  ('BU102', 'node-pd-split', 'lane-b5', 'lab', 11, 0, null, 'decision', 'แบ่งสาย Production', '50% 10A · 50% 10B', null),
  ('BU102', 'node-rd-10a', 'lane-b2', 'lab', 12, 0, 'ขั้นที่ 10', 'process', 'คัดแม่พันธุ์ [สาย R&D]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-rd-10b', 'lane-b2', 'lab', 12, 1, 'ขั้นที่ 10', 'process', 'เร่งราก (Rooting) [สาย R&D]', '45 วัน · M31 · 12oz', null),
  ('BU102', 'node-pd-10a', 'lane-b5', 'lab', 12, 0, 'ขั้นที่ 10', 'process', 'คัดแม่พันธุ์ [สาย Production]', '21 วัน · M28 · 12oz', null),
  ('BU102', 'node-pd-10b', 'lane-b5', 'lab', 12, 1, 'ขั้นที่ 10', 'process', 'เร่งราก (Rooting) [สาย Production]', '45 วัน · M31 · 12oz', null),
  ('BU102', 'node-hard-rd-11', 'lane-b4', 'field', 0, 0, 'ขั้นที่ 11', 'process', 'ปรับอุณหภูมิ เตรียม Hardening [R&D]', '1 วัน', null),
  ('BU102', 'node-hard-pd-11', 'lane-b6', 'field', 0, 0, 'ขั้นที่ 11', 'process', 'ปรับอุณหภูมิ เตรียม Hardening [Production]', '1 วัน', null),
  ('BU102', 'node-hard-rd-12', 'lane-b4', 'field', 1, 0, 'ขั้นที่ 12', 'process', 'ล้างราก + แช่ยากันเชื้อรา [R&D]', '1 วัน', null),
  ('BU102', 'node-hard-pd-12', 'lane-b6', 'field', 1, 0, 'ขั้นที่ 12', 'process', 'ล้างราก + แช่ยากันเชื้อรา [Production]', '1 วัน', null),
  ('BU102', 'node-hard-rd-13', 'lane-b4', 'field', 2, 0, 'ขั้นที่ 13', 'process', 'Hardening ลงตะกร้า [R&D]', '45 วัน · แกลบดำ+ทราย', null),
  ('BU102', 'node-hard-pd-13', 'lane-b6', 'field', 2, 0, 'ขั้นที่ 13', 'process', 'Hardening ลงตะกร้า [Production]', '45 วัน · แกลบดำ+ทราย', null),
  ('BU102', 'node-stage14', 'lane-b7', 'field', 3, 0, 'ขั้นที่ 14', 'process', 'ย้ายลงถุง 3 นิ้ว', '75 วัน · แกลบดำ+ทราย', null),
  ('BU102', 'node-stage15', 'lane-b8', 'field', 4, 0, 'ขั้นที่ 15', 'process', 'เปลี่ยนถุง 7 นิ้ว ออกกลางแจ้ง', '120 วัน · ดินสูตร 3', null),
  ('BU102', 'node-stage16', 'lane-b8', 'field', 5, 0, 'ขั้นที่ 16', 'process', 'เลี้ยงจนสูง 100 ซม.', 'พร้อมส่งมอบเพื่อปลูก', null),
  ('BU102', 'node-end', 'lane-b8', 'field', 6, 0, null, 'terminator', 'ส่งมอบกล้าไผ่เพื่อปลูก', null, null);

-- ---------- connections (32) — route/label_dx null except the 2 hand-tuned ones ----------
insert into public.process_connections (bu, id, from_node_id, to_node_id, label, route, label_dx) values
  ('BU102', 'conn-01', 'node-start', 'node-stage1', null, null, null),
  ('BU102', 'conn-02', 'node-stage1', 'node-stage2', null, null, null),
  ('BU102', 'conn-03', 'node-stage2', 'node-stage3', null, null, null),
  ('BU102', 'conn-04', 'node-stage3', 'node-stage4', null, null, null),
  ('BU102', 'conn-05', 'node-stage4', 'node-stage5', null, null, null),
  ('BU102', 'conn-06', 'node-stage5', 'node-stage6', null, null, null),
  ('BU102', 'conn-07', 'node-stage6', 'node-stage7', null, null, null),
  ('BU102', 'conn-08', 'node-stage7', 'node-stage8', null, null, null),
  ('BU102', 'conn-09', 'node-stage8', 'node-stage9', null, null, null),
  ('BU102', 'conn-10', 'node-stage9', 'node-decision9', null, null, null),
  ('BU102', 'conn-11', 'node-pd-stage5', 'node-pd-stage6', null, null, null),
  ('BU102', 'conn-12', 'node-pd-stage6', 'node-pd-stage7', null, null, null),
  ('BU102', 'conn-13', 'node-pd-stage7', 'node-pd-stage8', null, null, null),
  ('BU102', 'conn-14', 'node-pd-stage8', 'node-pd-stage9', null, null, null),
  ('BU102', 'conn-15', 'node-pd-stage9', 'node-pd-split', null, null, null),
  ('BU102', 'conn-16', 'node-decision9', 'node-rd-split', '40%', null, null),
  ('BU102', 'conn-17', 'node-decision9', 'node-pd-split', '60%', null, null),
  ('BU102', 'conn-18', 'node-rd-split', 'node-rd-10a', '50%', null, -34),
  ('BU102', 'conn-19', 'node-rd-split', 'node-rd-10b', '50%', null, null),
  ('BU102', 'conn-20', 'node-pd-split', 'node-pd-10a', '50%', null, -34),
  ('BU102', 'conn-21', 'node-pd-split', 'node-pd-10b', '50%', null, null),
  ('BU102', 'conn-22', 'node-rd-10b', 'node-hard-rd-11', null, null, null),
  ('BU102', 'conn-23', 'node-pd-10b', 'node-hard-pd-11', null, null, null),
  ('BU102', 'conn-24', 'node-hard-rd-11', 'node-hard-rd-12', null, null, null),
  ('BU102', 'conn-25', 'node-hard-rd-12', 'node-hard-rd-13', null, null, null),
  ('BU102', 'conn-26', 'node-hard-pd-11', 'node-hard-pd-12', null, null, null),
  ('BU102', 'conn-27', 'node-hard-pd-12', 'node-hard-pd-13', null, null, null),
  ('BU102', 'conn-28', 'node-hard-rd-13', 'node-stage14', 'ส่งต่อ', null, null),
  ('BU102', 'conn-29', 'node-hard-pd-13', 'node-stage14', 'ส่งต่อ', null, null),
  ('BU102', 'conn-30', 'node-stage14', 'node-stage15', null, null, null),
  ('BU102', 'conn-31', 'node-stage15', 'node-stage16', null, null, null),
  ('BU102', 'conn-32', 'node-stage16', 'node-end', null, null, null);

-- process_meta gets its first row on the first real publish from the app -- no seed needed here.
