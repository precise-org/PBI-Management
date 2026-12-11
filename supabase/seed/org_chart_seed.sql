-- ProcessCap — one-time seed migration: BU101/org-data.js (seed only — its
-- org-overrides.js is `null`, never published) and BU102/org-overrides.js (the real
-- published snapshot, transcribed byte-for-byte from the repo at time of writing)
-- into the org_levels/org_nodes tables created by migration 0001_org_chart.sql.
--
-- Run this ONCE in the Supabase SQL Editor, after 0001_org_chart.sql. Re-running is
-- safe (each block deletes its own BU's rows first) but there is normally no reason
-- to run it more than once — after this, "บันทึกขึ้นเว็บ" in the Org Chart is the
-- only thing that should ever write to these tables.

-- ---------- BU101 (seed only, from org-data.js) ----------

delete from org_nodes  where bu = 'BU101';
delete from org_levels where bu = 'BU101';

insert into org_levels (bu, id, label, seq) values
  ('BU101', 'lvl-top',  'Top Management', 0),
  ('BU101', 'lvl-dept', 'ฝ่าย/แผนก',       1),
  ('BU101', 'lvl-team', 'ทีม/บุคคล',       2);

insert into org_nodes (bu, id, level_id, parent_id, title, owner, detail, "order") values
  ('BU101', 'org-top',  'lvl-top',  null,       'กรรมการผู้จัดการ', '(ระบุชื่อผู้รับผิดชอบ)',
    'กำกับดูแลภาพรวมทั้งสายธุรกิจ Pulp & Packaging', 0),
  ('BU101', 'org-rd',   'lvl-dept', 'org-top',  'ฝ่าย R&D', '(ระบุชื่อผู้รับผิดชอบ)',
    'งานวิจัยและพัฒนากระบวนการผลิตเยื่อและบรรจุภัณฑ์', 0),
  ('BU101', 'org-prod', 'lvl-dept', 'org-top',  'ฝ่าย Production', '(ระบุชื่อผู้รับผิดชอบ)',
    'งานผลิตเชิงปริมาณ ตั้งแต่มัดเส้นใยจนถึงบรรจุภัณฑ์สำเร็จ', 1);

-- ---------- BU102 (real published snapshot, from org-overrides.js) ----------

delete from org_nodes  where bu = 'BU102';
delete from org_levels where bu = 'BU102';

insert into org_levels (bu, id, label, seq) values
  ('BU102', 'lvl-top',  'Top Management', 0),
  ('BU102', 'lvl-dept', 'แผนก',            1),
  ('BU102', 'lvl-team', 'ทีม',             2);

insert into org_nodes (bu, id, level_id, parent_id, title, owner, detail, "order") values
  ('BU102', 'org-top', 'lvl-top', null, 'Business Management', 'คุณเก่ง',
    'กำกับดูแลภาพรวมทั้งสายธุรกิจ Micropropagation', 0),
  ('BU102', 'org-rd', 'lvl-dept', 'org-top', 'แปลงแม่พันธุ์', 'หัวหน้าส่วน',
    'รับกล้าต่อจาก Nursery เปลี่ยนจากถุงเพาะขนาด 3 นิ้ว ลงในถุงขนาด 7 นิ้ว บรรจุ potting soil อนุบาลบนลากลางแจ้ง  อัตราการอด 85%', 3),
  ('BU102', 'org-prod', 'lvl-dept', 'org-top', 'Lab Tissue Culture', 'ผู้จัดการแผนก TC เป้',
    'งานผลิตเชิงปริมาณ ตั้งแต่ Sub-culture จนถึงส่งออกกล้า', 0),
  ('BU102', 'org-lab', 'lvl-team', 'org-ykch56', 'Hardening - Green house', 'น้องข้าว',
    'รับกล้า จาก TC Proct.  ล้างราก ย้ายลงถาดเพาะใน Green House อัตราการรอด 85%', 2),
  ('BU102', 'org-field', 'lvl-team', 'org-rd', 'Potting Soil', '(ระบุชื่อผู้รับผิดชอบ)',
    'ปฏิบัติงานนอกห้อง LAB (ขั้นที่ 11–16)', 4),
  ('BU102', 'org-855mj8', 'lvl-dept', 'org-top', 'โรงเรือนอนุบาล Nursery', 'โบ้',
    'รับกล้าต่อจาก Hardening เปลี่ยนลงถุงเพาะขนาด 3 นิ้ว อัตราการรอด 85%', 2),
  ('BU102', 'org-ykch56', 'lvl-dept', 'org-top', 'Hardening', 'โบ้',
    'รับต้นกล้าจาก Lab production เพื่อ Hardening ในโรงเรือนควบคุมสภาพแวดล้อม Green House อัตราการรอด 85%', 1),
  ('BU102', 'org-8thgah', 'lvl-team', 'org-855mj8', 'Nursey 3-1', '', '', 3),
  ('BU102', 'org-6unm0q', 'lvl-team', 'org-prod', 'Lab R&D', 'เป้',
    'หาสูตรชักนำยอด และชักนำราก', 0),
  ('BU102', 'org-pizm07', 'lvl-team', 'org-prod', 'Lab-Production', 'Head of TC Production',
    'เป้าหมายการผลิต 5 แสนกล้าในปี 25027 รับ Explant จาก R&D มาขยายต่อ คุมควบการผลิต subculture  อัตราการรอด 90%', 1),
  ('BU102', 'org-h5kyln', 'lvl-dept', 'org-top', 'Admin', 'พี่เจมส์',
    'บันทึกการผลิตกล้ารายวัน การับกล้า การส่งออกกล้า ตรวจเช็คสต๊อคกล้า สต๊อควัตถุดิบ ทำเรื่องสั่งซื้อเสนอ SM TC และ SM HD,Nurs,Potting soli  จัดทำ Memo เบิกจ่ายค่าแรงคน และต่างๆที่เกี่ยวข้อง', 4),
  ('BU102', 'org-gqdffc', 'lvl-team', 'org-ykch56', 'Hardening R&D', 'น้องข้าว',
    'เปรียบเทียบวัสดุเพาะกล้า สูตรดิน  ภาชนะ ขบวนการผลิต เพื่อลดต้นทุน เพิ่ม capacity  เพื่อกำลังการผลิตให้ได้ตามเป้า', 5),
  ('BU102', 'org-mcesew', 'lvl-team', 'org-rd', 'เปลี่ยนถุง', '', '', 6),
  ('BU102', 'org-kmpcv8', 'lvl-team', 'org-rd', 'ขนย้ายกล้า', '', '', 7),
  ('BU102', 'org-a5ebg7', 'lvl-team', 'org-rd', 'จัดเรียงกล้า', '', '', 8),
  ('BU102', 'org-wlajej', 'lvl-team', 'org-prod', 'Production', '', '', 9),
  ('BU102', 'org-tblgmv', 'lvl-team', 'org-rd', 'QC ตรวจเช็คการปนเปื้อน', '',
    'ตรวจเช็คการปนเปื้อน คักแยกขวดที่ Con.ย้ายออก จดบันทึกข้อมูล Lab TC Proct.', 10);
