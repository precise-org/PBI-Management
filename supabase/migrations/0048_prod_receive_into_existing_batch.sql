-- 0048_prod_receive_into_existing_batch.sql — Production: รับจาก R&D แล้วเลือกเติมเข้า Batch "รอเปลี่ยนขวด" ที่มีอยู่แล้วได้
-- (Production, ผู้ใช้สั่ง 2026-12-14) prod_receive_rnd เพิ่มพารามิเตอร์ p_batch (null = สร้าง Batch ใหม่เหมือนเดิม)
--   เติมเข้าได้เฉพาะ Batch kind 'in_rnd' ของ BU เดียวกัน, สายพันธุ์เดียวกัน, ยังอยู่ขั้น IN และยังมีขวดคงเหลือรอเปลี่ยน (ยังไม่เสร็จสิ้น)
--   ผล: start_qty ของ Batch เดิมเพิ่มตามจำนวนผ่านเกณฑ์ + บันทึกที่มาใน prod_batch_sources
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated (ตรวจสิทธิ์ Production ข้างใน)

drop function if exists public.prod_receive_rnd(text, text, date, jsonb, text, text);

create or replace function public.prod_receive_rnd(p_email text, p_bu text, p_on date, p_items jsonb, p_reason text, p_note text, p_batch text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_in jsonb; v_pass int; v_back boolean; v_var text; v_v text; v_id text; x jsonb; r public.prod_receipts%rowtype;
  b public.prod_batches%rowtype;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_batch is not null then
    select * into b from public.prod_batches where batch_id = p_batch and bu = p_bu for update;
    if not found then raise exception 'ไม่พบ Batch %', p_batch; end if;
    if b.kind <> 'in_rnd' then raise exception 'เติมเข้าได้เฉพาะ Batch รอเปลี่ยนขวด (จาก R&D)'; end if;
    if public.prod_batch_left(p_batch) < 1 then raise exception 'Batch % เปลี่ยนขวดเสร็จสิ้นแล้ว — เติมเพิ่มไม่ได้', p_batch; end if;
  end if;
  v_in := public.prod_intake_rnd(p_email, p_bu, p_on, p_items, p_reason, p_note);
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  select coalesce(sum((e->>'received')::int), 0) into v_pass from jsonb_array_elements(v_in->'items') e;
  if v_pass > 0 then
    for x in select e from jsonb_array_elements(v_in->'items') e where (e->>'received')::int > 0 loop
      select * into r from public.prod_receipts where intake_no = x->>'intake_no';
      select l.variety_code into v_v from public.rnd_lots l where l.lot_id = r.lot_id;
      if v_var is null then v_var := v_v; elsif v_var is distinct from v_v then raise exception 'ใบที่มีของผ่านเกณฑ์ต้องเป็นสายพันธุ์เดียวกัน (1 Batch = สายพันธุ์เดียว)'; end if;
    end loop;
    if p_batch is null then
      v_id := public.prod_new_batch(p_bu, p_on, 'in_rnd', v_var, 'ขวด', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    else
      if b.variety is distinct from v_var then raise exception 'สายพันธุ์ไม่ตรงกับ Batch % — เติมได้เฉพาะสายพันธุ์เดียวกัน', p_batch; end if;
      v_id := p_batch;
      update public.prod_batches set start_qty = coalesce(start_qty, 0) + v_pass where batch_id = v_id;
    end if;
    insert into public.prod_batch_sources (batch_id, receipt_id, qty)
    select v_id, r2.id, (e->>'received')::int from jsonb_array_elements(v_in->'items') e
      join public.prod_receipts r2 on r2.intake_no = e->>'intake_no' where (e->>'received')::int > 0;
    perform public.prod_log(p_email, case when p_batch is null then 'รับจาก R&D เป็น Batch (รอเปลี่ยนขวด)' else 'รับจาก R&D เติมเข้า Batch เดิม (รอเปลี่ยนขวด)' end, v_id,
      format('ผ่านเกณฑ์ %s ขวด · %s', v_pass, to_char(p_on, 'DD/MM/YYYY')));
  end if;
  return jsonb_build_object('items', v_in->'items', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id, 'added', p_batch is not null);
end $$;

revoke all on function public.prod_receive_rnd(text, text, date, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_receive_rnd(text, text, date, jsonb, text, text, text) to authenticated;
