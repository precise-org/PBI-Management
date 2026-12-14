-- 0047_prod_receive_pending_convert.sql — Production: รับเข้าเป็น Batch "รอเปลี่ยนขวด/รอเปลี่ยนถุง" แล้วบันทึกการเปลี่ยนทยอยทีหลัง
-- (Production, ผู้ใช้สั่ง 2026-12-14) งานจริง: ตรวจรับเข้า Batch ก่อน ส่วนการเปลี่ยนขวด/เปลี่ยนถุงทยอยทำหลายวัน ยังไม่รู้ว่าจะได้กี่ขวด/กี่ต้น
--   ตอนรับ: กรอกผ่านเกณฑ์ / ไม่ผ่าน (ไม่ผ่าน = เสียตอนรับ) เท่านั้น → Batch ใหม่ที่จำนวน = ผ่านเกณฑ์
--     R&D      → kind 'in_rnd' (รอเปลี่ยนขวด, หน่วยขวด)
--     Supplier → kind 'in_sup' (รอเปลี่ยนถุง, หน่วยต้น)
--   ตอนเปลี่ยน (ทยอยได้หลายครั้ง): บันทึก "ใช้ไป X" + "ได้ Y" (Y มากหรือน้อยกว่า X ได้) ไม่ต้องกรอกของเสีย — ส่วนเสียไปบันทึกในขั้นถัดไปของ Batch ปลายทาง
--     prod_convert_rnd → Batch เร่งราก (10B) + แม่พันธุ์ (ขั้นที่ 6) · prod_convert_bag → Batch เปลี่ยนถุง (ขั้นที่ 15)
--     ถ้า Batch ปลายทางชนิดเดียวกัน (สูตร/ขนาดเดียวกัน) ยังไม่ถูกย้ายขั้น ให้เติมเข้า Batch เดิม ไม่แตกเป็น Batch ใหม่ทุกครั้ง
--   คงเหลือของ Batch รอเปลี่ยน = ตั้งต้น − Σ ใช้ไป (prod_batch_left เดิมหักจาก prod_batch_sources.parent_batch อยู่แล้ว)
--   ของที่ไม่ได้เปลี่ยนแล้ว ใช้ "บันทึกต้นตาย" ตัดออกเอง (ไม่เพิ่มเมนูปิดงาน)
-- ฟังก์ชันเดิม (prod_intake_*/prod_batch_from_*) ไม่แตะ — ใช้นำของค้างในคลังรับเข้าก่อนหน้านี้เข้า Batch ต่อไปได้
-- กฎ GRANT: revoke all จาก public/anon/authenticated แล้ว grant execute เฉพาะ authenticated (ตรวจสิทธิ์ Production ข้างใน)

alter table public.prod_batches drop constraint if exists prod_batches_kind_check;
alter table public.prod_batches add constraint prod_batches_kind_check check (kind in ('legacy','mother','root','bag','in_rnd','in_sup'));

drop function if exists public.prod_receive_rnd(text, text, date, jsonb, text, text, integer, integer, text, text, text, text);
drop function if exists public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, integer);

-- รับจาก R&D: ตรวจรับ (ผ่าน/ไม่ผ่าน/ปิดใบ) → Batch รอเปลี่ยนขวด จำนวน = ผ่านเกณฑ์รวม (สายพันธุ์เดียว)
create or replace function public.prod_receive_rnd(p_email text, p_bu text, p_on date, p_items jsonb, p_reason text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_in jsonb; v_pass int; v_back boolean; v_var text; v_v text; v_id text; x jsonb; r public.prod_receipts%rowtype;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  v_in := public.prod_intake_rnd(p_email, p_bu, p_on, p_items, p_reason, p_note);
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  select coalesce(sum((e->>'received')::int), 0) into v_pass from jsonb_array_elements(v_in->'items') e;
  if v_pass > 0 then
    for x in select e from jsonb_array_elements(v_in->'items') e where (e->>'received')::int > 0 loop
      select * into r from public.prod_receipts where intake_no = x->>'intake_no';
      select l.variety_code into v_v from public.rnd_lots l where l.lot_id = r.lot_id;
      if v_var is null then v_var := v_v; elsif v_var is distinct from v_v then raise exception 'ใบที่มีของผ่านเกณฑ์ต้องเป็นสายพันธุ์เดียวกัน (1 Batch = สายพันธุ์เดียว)'; end if;
    end loop;
    v_id := public.prod_new_batch(p_bu, p_on, 'in_rnd', v_var, 'ขวด', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    insert into public.prod_batch_sources (batch_id, receipt_id, qty)
    select v_id, r2.id, (e->>'received')::int from jsonb_array_elements(v_in->'items') e
      join public.prod_receipts r2 on r2.intake_no = e->>'intake_no' where (e->>'received')::int > 0;
    perform public.prod_log(p_email, 'รับจาก R&D เป็น Batch (รอเปลี่ยนขวด)', v_id, format('ผ่านเกณฑ์ %s ขวด · %s', v_pass, to_char(p_on, 'DD/MM/YYYY')));
  end if;
  return jsonb_build_object('items', v_in->'items', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id);
end $$;

-- รับจาก Supplier: บันทึกรับ (ผ่าน/ไม่ผ่าน) → Batch รอเปลี่ยนถุง จำนวน = ผ่านเกณฑ์ (ไม่ผ่านทั้งหมด = ไม่สร้าง Batch)
create or replace function public.prod_receive_supplier(p_email text, p_bu text, p_on date, p_supplier text, p_variety text,
                                                        p_sent int, p_rejected int, p_reason text, p_unit_cost numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_in jsonb; v_pass int; v_id text; v_back boolean;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  v_in := public.prod_intake_supplier(p_email, p_bu, p_on, p_supplier, p_variety, p_sent, p_rejected, p_reason, p_unit_cost, p_note);
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  v_pass := p_sent - coalesce(p_rejected, 0);
  if v_pass > 0 then
    v_id := public.prod_new_batch(p_bu, p_on, 'in_sup', btrim(p_variety), 'ต้น', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    insert into public.prod_batch_sources (batch_id, intake_no, qty) values (v_id, v_in->>'intake_no', v_pass);
    perform public.prod_log(p_email, 'รับจาก Supplier เป็น Batch (รอเปลี่ยนถุง)', v_id, format('ผ่านเกณฑ์ %s ต้น · %s', v_pass, to_char(p_on, 'DD/MM/YYYY')));
  end if;
  return jsonb_build_object('intake_no', v_in->>'intake_no', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id);
end $$;

-- บันทึกการเปลี่ยนขวด (ทยอยได้): Batch รอเปลี่ยนขวด → เร่งราก (10B) / แม่พันธุ์ (ขั้นที่ 6); p_used = ขวดที่นำมาเปลี่ยนครั้งนี้, p_root/p_mother = ขวดที่ได้
create or replace function public.prod_convert_rnd(p_email text, p_bu text, p_batch text, p_on date, p_used int, p_root int, p_mother int,
                                                   p_medium text, p_size text, p_mother_medium text, p_mother_size text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  lk record; v_name text; b public.prod_batches; v_left int; v_back boolean; v_ro int := coalesce(p_root, 0); v_mo int := coalesce(p_mother, 0);
  v_root text; v_mother text; v_share_m int; v_used int := p_used; c record;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  if b.kind <> 'in_rnd' then raise exception 'Batch นี้ไม่ใช่ Batch รอเปลี่ยนขวด'; end if;
  v_left := public.prod_batch_left(b.batch_id);
  if v_used is null or v_used < 1 or v_used > v_left then raise exception 'ขวดที่นำมาเปลี่ยนต้องอยู่ระหว่าง 1 ถึง %', v_left; end if;
  if v_ro < 0 or v_mo < 0 then raise exception 'จำนวนต้องไม่ติดลบ'; end if;
  if v_ro + v_mo < 1 then raise exception 'ใส่จำนวนขวดที่ได้ (เร่งรากหรือแม่พันธุ์) อย่างน้อย 1'; end if;
  if v_ro > 0 then perform public.prod_check_medium(p_medium); end if;
  if v_mo > 0 then perform public.prod_check_medium(p_mother_medium); end if;
  v_back := public.prod_check_date(p_on, b.received_on, 'วันที่รับเข้า Batch');
  -- เติมเข้า Batch ปลายทางเดิม ถ้าสูตร/ขนาดขวดเดียวกันและยังไม่ถูกย้ายขั้น
  if v_ro > 0 then
    select c2.batch_id into v_root from public.prod_batches c2
     where c2.parent_batch = b.batch_id and c2.kind = 'root' and c2.medium is not distinct from btrim(p_medium) and c2.bottle_size is not distinct from nullif(btrim(p_size), '')
       and not exists (select 1 from public.prod_batch_events e where e.batch_id = c2.batch_id and e.kind = 'move')
     order by c2.batch_id limit 1;
    if v_root is null then
      v_root := public.prod_new_batch(p_bu, p_on, 'root', b.variety, 'ขวด', v_ro, '10B', 'C0', b.batch_id, btrim(p_medium), nullif(btrim(p_size), ''), v_name, p_note, v_back);
    else update public.prod_batches set start_qty = start_qty + v_ro where batch_id = v_root; end if;
  end if;
  if v_mo > 0 then
    select c2.batch_id into v_mother from public.prod_batches c2
     where c2.parent_batch = b.batch_id and c2.kind = 'mother' and c2.medium is not distinct from btrim(p_mother_medium) and c2.bottle_size is not distinct from nullif(btrim(p_mother_size), '')
       and not exists (select 1 from public.prod_batch_events e where e.batch_id = c2.batch_id and e.kind = 'move')
     order by c2.batch_id limit 1;
    if v_mother is null then
      v_mother := public.prod_new_batch(p_bu, p_on, 'mother', b.variety, 'ขวด', v_mo, '6', 'C0', b.batch_id, btrim(p_mother_medium), nullif(btrim(p_mother_size), ''), v_name, p_note, v_back);
    else update public.prod_batches set start_qty = start_qty + v_mo where batch_id = v_mother; end if;
  end if;
  -- ส่วนแบ่งขวดที่ใช้ ตามสัดส่วนขวดที่ได้ (มี 2 Batch และใช้ ≥ 2 ขวด ให้ได้คนละ ≥ 1)
  if v_mother is null then v_share_m := 0;
  elsif v_root is null then v_share_m := v_used;
  elsif v_used < 2 then v_share_m := v_used;
  else v_share_m := greatest(1, least(v_used - 1, round(v_used::numeric * v_mo / (v_mo + v_ro))::int));
  end if;
  if v_mother is not null then insert into public.prod_batch_sources (batch_id, parent_batch, qty) values (v_mother, b.batch_id, v_share_m); end if;
  if v_root is not null then insert into public.prod_batch_sources (batch_id, parent_batch, qty) values (v_root, b.batch_id, v_used - v_share_m); end if;
  perform public.prod_log(p_email, 'บันทึกการเปลี่ยนขวด', b.batch_id,
    format('ใช้ %s ขวด → ได้ %s (เร่งราก %s %s · แม่พันธุ์ %s %s) · %s', v_used, v_ro + v_mo, v_ro, coalesce(v_root, ''), v_mo, coalesce(v_mother, ''), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', b.batch_id, 'root', v_root, 'mother', v_mother, 'left', v_left - v_used, 'backdated', v_back);
end $$;

-- บันทึกการเปลี่ยนถุง (ทยอยได้): Batch รอเปลี่ยนถุง → Batch เปลี่ยนถุง ขั้นที่ 15 (ถุงดำ 5 นิ้ว); p_used = ต้นที่นำมาเปลี่ยน, p_got = ต้นที่ได้
create or replace function public.prod_convert_bag(p_email text, p_bu text, p_batch text, p_on date, p_used int, p_got int, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lk record; v_name text; b public.prod_batches; v_left int; v_back boolean; v_bag text; v_got int;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  if b.kind <> 'in_sup' then raise exception 'Batch นี้ไม่ใช่ Batch รอเปลี่ยนถุง'; end if;
  v_left := public.prod_batch_left(b.batch_id);
  if p_used is null or p_used < 1 or p_used > v_left then raise exception 'ต้นที่นำมาเปลี่ยนถุงต้องอยู่ระหว่าง 1 ถึง %', v_left; end if;
  v_got := coalesce(p_got, p_used);
  if v_got < 1 then raise exception 'จำนวนต้นที่ได้ต้องมากกว่า 0'; end if;
  v_back := public.prod_check_date(p_on, b.received_on, 'วันที่รับเข้า Batch');
  select c2.batch_id into v_bag from public.prod_batches c2
   where c2.parent_batch = b.batch_id and c2.kind = 'bag'
     and not exists (select 1 from public.prod_batch_events e where e.batch_id = c2.batch_id and e.kind = 'move')
   order by c2.batch_id limit 1;
  if v_bag is null then
    v_bag := public.prod_new_batch(p_bu, p_on, 'bag', b.variety, 'ต้น', v_got, '15', null, b.batch_id, null, null, v_name, p_note, v_back);
  else update public.prod_batches set start_qty = start_qty + v_got where batch_id = v_bag; end if;
  insert into public.prod_batch_sources (batch_id, parent_batch, qty) values (v_bag, b.batch_id, p_used);
  perform public.prod_log(p_email, 'บันทึกการเปลี่ยนถุง', b.batch_id, format('ใช้ %s ต้น → ได้ %s ต้น (%s) · %s', p_used, v_got, v_bag, to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', b.batch_id, 'bag', v_bag, 'left', v_left - p_used, 'backdated', v_back);
end $$;

revoke all on function public.prod_receive_rnd(text, text, date, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.prod_receive_rnd(text, text, date, jsonb, text, text) to authenticated;
revoke all on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text) from public, anon, authenticated;
grant execute on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text) to authenticated;
revoke all on function public.prod_convert_rnd(text, text, text, date, integer, integer, integer, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_convert_rnd(text, text, text, date, integer, integer, integer, text, text, text, text, text) to authenticated;
revoke all on function public.prod_convert_bag(text, text, text, date, integer, integer, text) from public, anon, authenticated;
grant execute on function public.prod_convert_bag(text, text, text, date, integer, integer, text) to authenticated;
