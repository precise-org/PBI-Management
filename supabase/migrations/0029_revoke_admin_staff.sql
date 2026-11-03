-- 0029_revoke_admin_staff.sql — ปิดทางจัดการเจ้าหน้าที่ LAB/Production จากหน้า Admin
-- เมนู "เจ้าหน้าที่ LAB / Production" ถูกเอาออกจาก admin/ แล้ว — เพิ่ม/แก้เจ้าหน้าที่ + ตั้งรหัสพนักงาน ทำที่หน้า Planning
-- (BU102/planning.html#staff) ผ่าน plan_save_staff / plan_set_staff_pin ของ 0028 (สิทธิ์ plan_edit ราย BU)
-- รันหลัง 0028 และหลังตรวจว่าหน้า Planning เพิ่ม/แก้เจ้าหน้าที่ได้จริงแล้ว — รันซ้ำได้
-- ไม่ลบฟังก์ชัน (ถอนสิทธิ์อย่างเดียว ย้อนกลับได้ด้วย grant execute ... to authenticated)
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and p.proname in ('admin_save_lab_staff', 'admin_set_staff_pin', 'admin_set_staff_position') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- ตรวจหลังรัน (ทุกแถวต้องเป็น false):
-- select p.oid::regprocedure, has_function_privilege('authenticated', p.oid, 'execute') auth_x,
--        has_function_privilege('anon', p.oid, 'execute') anon_x
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname in ('admin_save_lab_staff','admin_set_staff_pin','admin_set_staff_position');
