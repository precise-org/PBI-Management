-- 0049_prod_receive_supplier_into_existing_batch.sql — Production: รับจาก Supplier แล้วเลือกเติมเข้า Batch "รอเปลี่ยนถุง" ที่มีอยู่แล้วได้
-- (Production, ผู้ใช้สั่ง 2026-12-14) prod_receive_supplier เพิ่มพารามิเตอร์ท้าย p_batch (null = สร้าง Batch ใหม่เหมือนเดิม)
--   เติมเข้าได้เฉพาะ Batch kind 'in_sup' ของ BU เดียวกัน สายพันธุ์เดียวกัน และยังมีต้นคงเหลือรอเปลี่ยนถุง (prod_batch_left >= 1)
--   ผล: start_qty เพิ่มตามจำนวนผ่านเกณฑ์ + บันทึกที่มาใน prod_batch_sources
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated (ตรวจสิทธิ์ Production ข้างใน)

drop function if exists public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text);

create or replace function public.prod_receive_supplier(p_email text, p_bu text, p_on date, p_supplier text, p_variety text,
                                                        p_sent int, p_rejected int, p_reason text, p_unit_cost numeric, p_note text, p_batch text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_in jsonb; v_pass int; v_id text; v_back boolean; b public.prod_batches%rowtype;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_batch is not null then
    select * into b from public.prod_batches where batch_id = p_batch and bu = p_bu for update;
    if not found then raise exception 'ไม่พบ Batch %', p_batch; end if;
    if b.kind <> 'in_sup' then raise exception 'เติมเข้าได้เฉพาะ Batch รอเปลี่ยนถุง (จาก Supplier)'; end if;
    if b.variety is distinct from btrim(p_variety) then raise exception 'สายพันธุ์ไม่ตรงกับ Batch % — เติมได้เฉพาะสายพันธุ์เดียวกัน', p_batch; end if;
    if public.prod_batch_left(p_batch) < 1 then raise exception 'Batch % เปลี่ยนถุงเสร็จสิ้นแล้ว — เติมเพิ่มไม่ได้', p_batch; end if;
  end if;
  v_in := public.prod_intake_supplier(p_email, p_bu, p_on, p_supplier, p_variety, p_sent, p_rejected, p_reason, p_unit_cost, p_note);
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  v_pass := p_sent - coalesce(p_rejected, 0);
  if v_pass > 0 then
    if p_batch is null then
      v_id := public.prod_new_batch(p_bu, p_on, 'in_sup', btrim(p_variety), 'ต้น', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    else
      v_id := p_batch;
      update public.prod_batches set start_qty = coalesce(start_qty, 0) + v_pass where batch_id = v_id;
    end if;
    insert into public.prod_batch_sources (batch_id, intake_no, qty) values (v_id, v_in->>'intake_no', v_pass);
    perform public.prod_log(p_email, case when p_batch is null then 'รับจาก Supplier เป็น Batch (รอเปลี่ยนถุง)' else 'รับจาก Supplier เติมเข้า Batch เดิม (รอเปลี่ยนถุง)' end, v_id,
      format('ผ่านเกณฑ์ %s ต้น · %s', v_pass, to_char(p_on, 'DD/MM/YYYY')));
  end if;
  return jsonb_build_object('intake_no', v_in->>'intake_no', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id, 'added', p_batch is not null);
end $$;

revoke all on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text) from public, anon, authenticated;
grant execute on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text) to authenticated;
