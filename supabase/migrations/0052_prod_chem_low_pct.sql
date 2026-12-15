-- 0052_prod_chem_low_pct.sql — Production: ปรับเกณฑ์ "ใกล้หมด" ของสารอาหารรายขวดได้ต่อรายการ (ผู้ใช้สั่ง 2026-12-15)
-- prod_materials.low_pct = % ของปริมาณเต็มขวดที่ถือว่าใกล้หมด (ค่าตั้งต้น 20); prod_set_chem_pack เพิ่มพารามิเตอร์ท้าย p_low_pct (null = ไม่เปลี่ยน)
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated

alter table public.prod_materials add column if not exists low_pct numeric not null default 20;
alter table public.prod_materials drop constraint if exists prod_materials_low_pct_check;
alter table public.prod_materials add constraint prod_materials_low_pct_check check (low_pct >= 1 and low_pct <= 99);

drop function if exists public.prod_set_chem_pack(text, text, text, numeric, text);

create or replace function public.prod_set_chem_pack(p_email text, p_bu text, p_code text, p_qty numeric, p_unit text, p_low_pct numeric default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if not exists (select 1 from public.prod_materials where bu = p_bu and code = p_code and kind = 'chem') then raise exception 'ไม่พบสารอาหาร %', p_code; end if;
  if p_low_pct is not null and (p_low_pct < 1 or p_low_pct > 99) then raise exception 'เกณฑ์ใกล้หมดต้องอยู่ระหว่าง 1 ถึง 99 เปอร์เซ็นต์'; end if;
  if p_qty is null then
    update public.prod_materials set pack_qty = null, pack_unit = null, low_pct = coalesce(p_low_pct, low_pct) where bu = p_bu and code = p_code;
  else
    if p_qty <= 0 then raise exception 'ปริมาณต่อขวดต้องมากกว่า 0'; end if;
    if p_unit is null or p_unit not in ('mg', 'g', 'kg', 'mL', 'L') then raise exception 'หน่วยปริมาณต่อขวดไม่ถูกต้อง'; end if;
    update public.prod_materials set pack_qty = p_qty, pack_unit = p_unit, low_pct = coalesce(p_low_pct, low_pct) where bu = p_bu and code = p_code;
  end if;
  perform public.prod_log(p_email, 'ตั้งปริมาณต่อขวดสารอาหาร', p_code,
    case when p_qty is null then 'ล้างค่า' else format('%s %s ต่อขวด · ใกล้หมดเมื่อเหลือ ≤ %s%%', p_qty, p_unit, coalesce(p_low_pct::text, '(เดิม)')) end);
  return jsonb_build_object('code', p_code);
end $$;

revoke all on function public.prod_set_chem_pack(text, text, text, numeric, text, numeric) from public, anon, authenticated;
grant execute on function public.prod_set_chem_pack(text, text, text, numeric, text, numeric) to authenticated;
