-- 0054_prod_receipt_signature.sql — Production: ผู้ตรวจรับต้องเซ็นชื่อบนแท็บเล็ตทุกครั้งที่ตรวจรับจาก R&D (ผู้ใช้สั่ง 2026-12-15)
-- ลายเซ็นเก็บเป็นรูป PNG (data URL) ในตารางแยก prod_receipt_signatures (1 แถวต่อเลขรับ RR-…) — ไม่ใส่ใน prod_receipts เพราะตารางนั้นอ่านสาธารณะ
-- อ่านได้เฉพาะผู้ที่เข้าระบบ (รวมฝั่ง R&D/LAB ที่ใช้แสดงว่ารับแล้วพร้อมลายเซ็น) — เขียนผ่าน prod_receive_rnd เท่านั้น
-- prod_receive_rnd เพิ่มพารามิเตอร์ท้าย p_signature (บังคับ — ไม่มีลายเซ็นปฏิเสธ), ลบฟังก์ชันรุ่น 7 พารามิเตอร์ทิ้ง กันหน้าเก่าบันทึกโดยไม่เซ็น
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated; ตารางเปิด RLS + select เฉพาะ authenticated ไม่ grant สิทธิ์เขียน

create table if not exists public.prod_receipt_signatures (
  intake_no   text primary key,
  delivery_no text not null,
  lot_id      text,
  signature   text not null check (left(signature, 22) = 'data:image/png;base64,'),
  signed_by   text not null,
  signed_at   timestamptz not null default now()
);
alter table public.prod_receipt_signatures enable row level security;
drop policy if exists prod_receipt_signatures_read on public.prod_receipt_signatures;
create policy prod_receipt_signatures_read on public.prod_receipt_signatures for select to authenticated using (true);
revoke all on public.prod_receipt_signatures from public, anon, authenticated;
grant select on public.prod_receipt_signatures to authenticated;
create index if not exists prod_receipt_signatures_delivery on public.prod_receipt_signatures (delivery_no);

drop function if exists public.prod_receive_rnd(text, text, date, jsonb, text, text, text);

CREATE OR REPLACE FUNCTION public.prod_receive_rnd(p_email text, p_bu text, p_on date, p_items jsonb, p_reason text, p_note text, p_batch text DEFAULT NULL::text, p_signature text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_name text; v_in jsonb; v_pass int; v_back boolean; v_var text; v_v text; v_id text; x jsonb; r public.prod_receipts%rowtype;
  b public.prod_batches%rowtype;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception using message = U&'\0E44\0E21\0E48\0E21\0E35\0E2A\0E34\0E17\0E18\0E34\0E4C\0E01\0E23\0E2D\0E01\0E02\0E49\0E2D\0E21\0E39\0E25 Production'; end if;
  if p_signature is null or left(p_signature, 22) <> 'data:image/png;base64,' or length(p_signature) > 400000 then raise exception using message = U&'\0E01\0E23\0E38\0E13\0E32\0E40\0E0B\0E47\0E19\0E0A\0E37\0E48\0E2D\0E1C\0E39\0E49\0E15\0E23\0E27\0E08\0E23\0E31\0E1A'; end if;
  if p_batch is not null then
    select * into b from public.prod_batches where batch_id = p_batch and bu = p_bu for update;
    if not found then raise exception using message = format(U&'\0E44\0E21\0E48\0E1E\0E1A Batch %s',p_batch); end if;
    if b.kind <> 'in_rnd' then raise exception using message = U&'\0E40\0E15\0E34\0E21\0E40\0E02\0E49\0E32\0E44\0E14\0E49\0E40\0E09\0E1E\0E32\0E30 Batch \0E23\0E2D\0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E02\0E27\0E14 (\0E08\0E32\0E01 R&D)'; end if;
    if public.prod_batch_left(p_batch) < 1 then raise exception using message = format(U&'Batch %s \0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E02\0E27\0E14\0E40\0E2A\0E23\0E47\0E08\0E2A\0E34\0E49\0E19\0E41\0E25\0E49\0E27 \2014 \0E40\0E15\0E34\0E21\0E40\0E1E\0E34\0E48\0E21\0E44\0E21\0E48\0E44\0E14\0E49',p_batch); end if;
  end if;
  v_in := public.prod_intake_rnd(p_email, p_bu, p_on, p_items, p_reason, p_note);
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  select coalesce(sum((e->>'received')::int), 0) into v_pass from jsonb_array_elements(v_in->'items') e;
  if v_pass > 0 then
    for x in select e from jsonb_array_elements(v_in->'items') e where (e->>'received')::int > 0 loop
      select * into r from public.prod_receipts where intake_no = x->>'intake_no';
      select l.variety_code into v_v from public.rnd_lots l where l.lot_id = r.lot_id;
      if v_var is null then v_var := v_v; elsif v_var is distinct from v_v then raise exception using message = U&'\0E43\0E1A\0E17\0E35\0E48\0E21\0E35\0E02\0E2D\0E07\0E1C\0E48\0E32\0E19\0E40\0E01\0E13\0E11\0E4C\0E15\0E49\0E2D\0E07\0E40\0E1B\0E47\0E19\0E2A\0E32\0E22\0E1E\0E31\0E19\0E18\0E38\0E4C\0E40\0E14\0E35\0E22\0E27\0E01\0E31\0E19 (1 Batch = \0E2A\0E32\0E22\0E1E\0E31\0E19\0E18\0E38\0E4C\0E40\0E14\0E35\0E22\0E27)'; end if;
    end loop;
    if p_batch is null then
      v_id := public.prod_new_batch(p_bu, p_on, 'in_rnd', v_var, U&'\0E02\0E27\0E14', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    else
      if b.variety is distinct from v_var then raise exception using message = format(U&'\0E2A\0E32\0E22\0E1E\0E31\0E19\0E18\0E38\0E4C\0E44\0E21\0E48\0E15\0E23\0E07\0E01\0E31\0E1A Batch %s \2014 \0E40\0E15\0E34\0E21\0E44\0E14\0E49\0E40\0E09\0E1E\0E32\0E30\0E2A\0E32\0E22\0E1E\0E31\0E19\0E18\0E38\0E4C\0E40\0E14\0E35\0E22\0E27\0E01\0E31\0E19',p_batch); end if;
      v_id := p_batch;
      update public.prod_batches set start_qty = coalesce(start_qty, 0) + v_pass where batch_id = v_id;
    end if;
    insert into public.prod_batch_sources (batch_id, receipt_id, qty)
    select v_id, r2.id, (e->>'received')::int from jsonb_array_elements(v_in->'items') e
      join public.prod_receipts r2 on r2.intake_no = e->>'intake_no' where (e->>'received')::int > 0;
    perform public.prod_log(p_email, case when p_batch is null then U&'\0E23\0E31\0E1A\0E08\0E32\0E01 R&D \0E40\0E1B\0E47\0E19 Batch (\0E23\0E2D\0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E02\0E27\0E14)' else U&'\0E23\0E31\0E1A\0E08\0E32\0E01 R&D \0E40\0E15\0E34\0E21\0E40\0E02\0E49\0E32 Batch \0E40\0E14\0E34\0E21 (\0E23\0E2D\0E40\0E1B\0E25\0E35\0E48\0E22\0E19\0E02\0E27\0E14)' end, v_id,
      format(U&'\0E1C\0E48\0E32\0E19\0E40\0E01\0E13\0E11\0E4C %s \0E02\0E27\0E14 \00B7 %s', v_pass, to_char(p_on, 'DD/MM/YYYY')));
  end if;
  insert into public.prod_receipt_signatures (intake_no, delivery_no, lot_id, signature, signed_by)
  select e->>'intake_no', e->>'delivery_no', (select r3.lot_id from public.prod_receipts r3 where r3.intake_no = e->>'intake_no' limit 1), p_signature, v_name
    from jsonb_array_elements(v_in->'items') e where e->>'intake_no' is not null;
  return jsonb_build_object('items', v_in->'items', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id, 'added', p_batch is not null);
end $function$;

revoke all on function public.prod_receive_rnd(text, text, date, jsonb, text, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_receive_rnd(text, text, date, jsonb, text, text, text, text) to authenticated;
