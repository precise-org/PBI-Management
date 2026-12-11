-- 0046_prod_receive_direct.sql — Production: รับเข้าทุกแบบ (R&D / Supplier) เป็น Batch ทันที ไม่ผ่านคลังรับเข้าก่อน (Data Entry, ผู้ใช้สั่ง 2026-12-11)
-- เดิม (0038/0039): ตรวจรับ → คลังรับเข้า (RR-…/RS-…) แล้วค่อยไปกด "รับเข้ากระบวนการ" ตั้ง Batch อีกครั้ง
-- ใหม่: ฟังก์ชันตัวห่อ 2 ตัว ทำในทรานแซกชันเดียว (ผิดตรงไหน = ย้อนกลับทั้งหมด ไม่มีของค้างครึ่งทาง)
--   prod_receive_rnd      = prod_intake_rnd (ตรวจรับ ผ่าน/ไม่ผ่าน/ปิดใบ) + prod_batch_from_rnd (ตัดแยกเนื้อเยื่อ → Batch เร่งราก + แม่พันธุ์)
--                           ของที่ผ่านเกณฑ์ใช้หมดทั้งหมดทันที (คงเหลือในคลัง = 0)
--   prod_receive_supplier = prod_intake_supplier (บันทึกรับ ผ่าน/ไม่ผ่าน) + prod_batch_from_supplier (Batch เปลี่ยนถุง ขั้นที่ 15)
-- ถ้าไม่มีของผ่านเกณฑ์เลย (ไม่ผ่านทั้งหมด) = บันทึกการรับอย่างเดียว ไม่สร้าง Batch (ต้องไม่ใส่จำนวน)
-- ฟังก์ชันเดิม 4 ตัว (prod_intake_rnd / prod_batch_from_rnd / prod_intake_supplier / prod_batch_from_supplier) ยังคงไว้ — ใช้นำของที่ค้างในคลังรับเข้าก่อนหน้านี้เข้า Batch
-- ตาราง/ข้อมูลเดิมไม่เปลี่ยน — รันซ้ำได้
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated (ฟังก์ชันตรวจสิทธิ์ Production ข้างใน)

-- p_items = [{delivery_no, lot_id, received, rejected, close}] (เหมือน prod_intake_rnd)
-- p_mother / p_root = ขวดหลังตัดแยก (รวมต้อง ≥ 1 เมื่อมีของผ่านเกณฑ์); p_medium/p_size = เร่งราก, p_mother_medium/p_mother_size = แม่พันธุ์
create or replace function public.prod_receive_rnd(p_email text, p_bu text, p_on date, p_items jsonb, p_reason text, p_note text,
                                                   p_mother int, p_root int, p_medium text, p_size text,
                                                   p_mother_medium text, p_mother_size text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_in jsonb; v_pass int; v_srcs jsonb; v_b jsonb := '{}'::jsonb;
  v_mo int := coalesce(p_mother, 0); v_ro int := coalesce(p_root, 0);
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if v_mo < 0 or v_ro < 0 then raise exception 'จำนวนต้องไม่ติดลบ'; end if;
  -- 1) ตรวจรับ (ตรวจใบ/จำนวน/วันที่/สาเหตุ ข้างใน)
  v_in := public.prod_intake_rnd(p_email, p_bu, p_on, p_items, p_reason, p_note);
  select coalesce(sum((x->>'received')::int), 0) into v_pass from jsonb_array_elements(v_in->'items') x;
  -- 2) ของที่ผ่านเกณฑ์ → ตัดแยกเนื้อเยื่อ → Batch ทันที (ใช้หมดทุกรายการรับของครั้งนี้)
  if v_pass > 0 then
    select jsonb_agg(jsonb_build_object('receipt_id', r.id, 'qty', r.received) order by r.id) into v_srcs
      from jsonb_array_elements(v_in->'items') x
      join public.prod_receipts r on r.intake_no = x->>'intake_no'
     where r.received > 0;
    v_b := public.prod_batch_from_rnd(p_email, p_bu, p_on, v_srcs, v_mo, v_ro, p_medium, p_size, p_mother_medium, p_mother_size, p_note);
  elsif v_mo + v_ro > 0 then
    raise exception 'ไม่มีของที่ผ่านเกณฑ์ — ไม่ต้องใส่จำนวนเร่งราก / แม่พันธุ์';
  end if;
  return jsonb_build_object('items', v_in->'items', 'backdated', v_in->'backdated', 'passed', v_pass,
                            'mother', v_b->>'mother', 'root', v_b->>'root');
end $$;

-- รับจาก Supplier: ผ่านเกณฑ์ (ส่ง − ไม่ผ่าน) เข้า Batch เปลี่ยนถุงทันที; p_step ว่าง = ขั้นที่ 15 (ถุงดำ 5 นิ้ว); p_lost = ตายตอนย้ายถุง
create or replace function public.prod_receive_supplier(p_email text, p_bu text, p_on date, p_supplier text, p_variety text,
                                                        p_sent int, p_rejected int, p_reason text, p_unit_cost numeric, p_note text,
                                                        p_step text, p_lost int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_in jsonb; v_pass int; v_b jsonb := '{}'::jsonb; v_lost int := coalesce(p_lost, 0);
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if v_lost < 0 then raise exception 'จำนวนที่ตายต้องไม่ติดลบ'; end if;
  v_in := public.prod_intake_supplier(p_email, p_bu, p_on, p_supplier, p_variety, p_sent, p_rejected, p_reason, p_unit_cost, p_note);
  v_pass := p_sent - coalesce(p_rejected, 0);
  if v_pass > 0 then
    v_b := public.prod_batch_from_supplier(p_email, p_bu, p_on,
             jsonb_build_array(jsonb_build_object('intake_no', v_in->>'intake_no', 'qty', v_pass)),
             coalesce(nullif(btrim(p_step), ''), '15'), v_lost, p_note);
  elsif v_lost > 0 then
    raise exception 'ไม่มีของที่ผ่านเกณฑ์ — ไม่ต้องใส่จำนวนที่ตายตอนย้ายถุง';
  end if;
  return jsonb_build_object('intake_no', v_in->>'intake_no', 'backdated', v_in->'backdated', 'passed', v_pass,
                            'batch_id', v_b->>'batch_id');
end $$;

revoke all on function public.prod_receive_rnd(text, text, date, jsonb, text, text, integer, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_receive_rnd(text, text, date, jsonb, text, text, integer, integer, text, text, text, text) to authenticated;
revoke all on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, integer) from public, anon, authenticated;
grant execute on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, integer) to authenticated;
