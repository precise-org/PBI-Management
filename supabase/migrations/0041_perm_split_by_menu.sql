-- 0041_perm_split_by_menu.sql — แยกสิทธิ์ตามเมนู (ทุก BU ใช้ชุดเดียวกัน) — Session Admin, ผู้ใช้สั่ง "ทำตามที่คุณเสนอ" 2026-11-30
--
-- ผู้ใช้ตัดสินใจ: (1) แยกสิทธิ์ตามเมนู (2) ไม่เพิ่มสิทธิ์ "ดู" — ทุกบัญชีดูได้เหมือนเดิม (3) ติ๊กได้ล่วงหน้าทุก BU
-- สิทธิ์ที่เพิ่ม 5 ตัว (ใช้ได้ราย BU เหมือน org_edit):
--     cells_edit   แก้หน่วยการผลิต         (เดิมใช้ process_edit)
--     staff_edit   จัดการบุคลากร           (เดิมใช้ plan_edit — plan_staff_* / หน้า #staff)
--     load_edit    จัดการภาระงาน          (เดิมใช้ plan_edit — หน้า #load)
--     master_edit  แก้ค่ามาตรฐานการผลิต   (เดิมใช้ plan_edit — หน้า #master)
--     lab_variety  จัดการสายพันธุ์         (เดิมใช้ lab_recipe — lab_save_variety / lab_delete_variety)
-- สิทธิ์เดิมคงอยู่ตามความหมายของเมนูหลัก: org_edit=ผังองค์กร, process_edit=กระบวนการทำงาน, plan_edit=แผนการผลิต (Batch), lab_recipe=สูตรอาหาร
--
-- ย้าย Role เดิมให้อัตโนมัติ "เพิ่มอย่างเดียว" — ใครมีสิทธิ์เดิมได้สิทธิ์ใหม่ที่แยกจากมันครบ (ราย BU เดียวกัน) จึงไม่มีใครเสียสิทธิ์หรือได้เกินกว่าที่เคยทำได้:
--     process_edit → + cells_edit · plan_edit → + staff_edit, load_edit, master_edit · lab_recipe → + lab_variety
--
-- ⚠️ ตัวตรวจสิทธิ์ฝั่งฐานข้อมูล/หน้าเว็บของเมนูเหล่านี้ยัง "ใช้สิทธิ์เดิม" อยู่ (เป็นของแท็บอื่น) — สิทธิ์ใหม่ 5 ตัวจะมีผลจริงเมื่อแท็บเจ้าของเมนูเปลี่ยนมาตรวจสิทธิ์ใหม่
--    (หน้า Admin แสดงหมายเหตุสีเหลืองใต้ 5 แถวนั้น — ลบหมายเหตุที่ PENDING_ENFORCE ใน admin/admin.js เมื่อแท็บนั้นเปลี่ยนแล้ว)
--    เพราะ Role เดิมได้ทั้งสิทธิ์เดิมและสิทธิ์ใหม่ การสลับตัวตรวจทีละแท็บจึงไม่ทำให้ใครใช้งานไม่ได้ระหว่างทาง
-- กฎ GRANT (CLAUDE.md): admin_perm_label revoke all from public, anon, authenticated (ฟังก์ชันภายใน) — รันซ้ำได้

begin;

-- ---------- 1) check constraint: เพิ่ม 5 สิทธิ์ ----------
do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.app_role_perms'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%org_edit%' loop
    execute format('alter table public.app_role_perms drop constraint %I', c);
  end loop;
end $$;
alter table public.app_role_perms add constraint app_role_perms_perm_check
  check (perm in ('org_edit','process_edit','cells_edit','staff_edit',
                  'plan_edit','load_edit','master_edit',
                  'lab_entry','lab_recipe','lab_variety',
                  'prod_entry','prod_approve','prod_soil_recipe',
                  'manage_users'));

-- ---------- 2) ชื่อสิทธิ์ในประวัติการแก้ไข ----------
create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้กระบวนการทำงาน'
    when 'cells_edit' then 'แก้หน่วยการผลิต' when 'staff_edit' then 'จัดการบุคลากร'
    when 'plan_edit' then 'แก้แผนการผลิต (Batch)' when 'load_edit' then 'จัดการภาระงาน'
    when 'master_edit' then 'แก้ค่ามาตรฐานการผลิต'
    when 'lab_entry' then 'กรอกข้อมูล LAB' when 'lab_recipe' then 'ตั้งสูตรอาหาร LAB'
    when 'lab_variety' then 'จัดการสายพันธุ์'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'prod_approve' then 'อนุมัติ Production (หัวหน้าการผลิต)'
    when 'prod_soil_recipe' then 'ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ---------- 3) ย้าย Role เดิม (เพิ่มอย่างเดียว) + บันทึกประวัติ ----------
do $$
declare v_n int; v_total int := 0; r record;
begin
  for r in select * from (values
      ('process_edit', 'cells_edit'),
      ('plan_edit', 'staff_edit'), ('plan_edit', 'load_edit'), ('plan_edit', 'master_edit'),
      ('lab_recipe', 'lab_variety')) t(old_perm, new_perm) loop
    insert into public.app_role_perms (role_id, perm, bu)
      select role_id, r.new_perm, bu from public.app_role_perms where perm = r.old_perm
    on conflict do nothing;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;
  end loop;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values ('admin-session (SQL)', 'account', 'access', 'แยกสิทธิ์ตามเมนู', 'ทุก Role',
          'เพิ่มสิทธิ์ใหม่ให้ Role เดิมตามสิทธิ์ที่แยกออกมา ' || v_total || ' รายการ (แก้หน่วยการผลิต, จัดการบุคลากร, จัดการภาระงาน, แก้ค่ามาตรฐานการผลิต, จัดการสายพันธุ์) — ไม่มีใครเสียสิทธิ์');
end $$;

commit;

-- ตรวจหลังรัน:
-- select r.name, string_agg(p.perm || ':' || p.bu, ', ' order by p.perm, p.bu) from public.app_roles r
--   left join public.app_role_perms p on p.role_id = r.id group by r.name order by 1;
-- select has_function_privilege('anon', 'public.admin_perm_label(text,text)', 'execute');   -- ต้อง false
