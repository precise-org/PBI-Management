-- 0042_staff_edit_enforce.sql — หน้าบุคลากร (#staff) ตรวจสิทธิ์ staff_edit แทน plan_edit
-- Session บุคลากร, ตามคำขอ Session Admin (สิทธิ์ staff_edit เพิ่มใน 0041; Role ที่มี plan_edit ได้ staff_edit ให้แล้ว)
-- plan_assert_editor ถูกเรียกเฉพาะโดย plan_staff_list / plan_save_staff (ตรวจแล้วทั้ง repo — plan_set_staff_pin ถูกลบใน 0036)
-- จึงเปลี่ยนตัวตรวจในฟังก์ชันเดิมได้โดยไม่กระทบฟังก์ชันอื่น (plan_state_* ตรวจ plan_edit ตรงๆ ไม่ผ่านตัวนี้)
-- กฎ GRANT: ฟังก์ชันภายใน ไม่ grant ใคร — รันซ้ำได้
create or replace function public.plan_assert_editor(p_bu text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_bu is null or not public.has_perm('staff_edit', p_bu) then
    raise exception 'ไม่มีสิทธิ์จัดการบุคลากรของ %', coalesce(p_bu, '-') using errcode = '42501';
  end if;
end $$;
revoke all on function public.plan_assert_editor(text) from public, anon, authenticated;
