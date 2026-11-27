-- 0039_prod_rnd_cutting.sql — Production: รับกล้าจาก R&D เข้ากระบวนการด้วยการตัดแยกเนื้อเยื่อ (Data Entry, 2026-11-27)
-- ผู้ใช้กำหนด: เอาขวดจากคลังรับเข้า X ขวด มาตัดแยกเนื้อเยื่อได้ Y ขวด (Y มากหรือน้อยกว่า X ได้) แล้วแบ่ง
--   เร่งราก (Batch ขั้นที่ 10B, สูตรอาหารเร่งราก) + แม่พันธุ์ (Batch ขั้นที่ 6, สูตรอาหารเลี้ยงต้น) = Y
-- เดิม (0038) บังคับ แม่พันธุ์ + เร่งราก + เสีย = X — เลิกใช้: ขวดที่นำออกจากคลังถูกใช้หมดเสมอ
-- prod_batch_sources: ขวดที่ใช้ (qty) กระจายให้ 2 Batch ตามสัดส่วน; Batch ที่ไม่ได้ส่วนแบ่ง (ใช้ 1 ขวดตั้ง 2 Batch) มีแถว qty 0 ไว้บอกที่มา
--   → ยกเลิก check (qty + lost > 0) (ยอดคลัง = รับ − Σ(qty + lost) ไม่เปลี่ยน)

do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.prod_batch_sources'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%qty + lost%' loop
    execute format('alter table public.prod_batch_sources drop constraint %I', c);
  end loop;
end $$;

drop function if exists public.prod_batch_from_rnd(text, text, date, jsonb, integer, integer, integer, text, text, text);

-- p_sources = [{receipt_id, qty}] (qty = ขวดที่นำออกจากคลัง); p_mother / p_root = ขวดหลังตัดแยก
-- p_medium/p_size = เร่งราก, p_mother_medium/p_mother_size = แม่พันธุ์ (ต้องเลือกสูตรเมื่อจำนวน > 0)
create or replace function public.prod_batch_from_rnd(p_email text, p_bu text, p_on date, p_sources jsonb,
                                                      p_mother int, p_root int, p_medium text, p_size text,
                                                      p_mother_medium text, p_mother_size text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_back boolean; it record; r public.prod_receipts%rowtype; v_left int; v_sum int := 0; v_var text; v_v text;
  v_mother text; v_root text; v_share int; v_take int; v_rest int; v_min date; v_mo int := coalesce(p_mother, 0); v_ro int := coalesce(p_root, 0);
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_sources is null or jsonb_typeof(p_sources) <> 'array' or jsonb_array_length(p_sources) = 0 then raise exception 'เลือกรายการรับอย่างน้อย 1 รายการ'; end if;
  if v_mo < 0 or v_ro < 0 then raise exception 'จำนวนต้องไม่ติดลบ'; end if;
  if v_mo + v_ro < 1 then raise exception 'ใส่จำนวนเร่งรากหรือแม่พันธุ์อย่างน้อย 1'; end if;
  if v_ro > 0 then perform public.prod_check_medium(p_medium); end if;
  if v_mo > 0 then perform public.prod_check_medium(p_mother_medium); end if;
  perform pg_advisory_xact_lock(hashtext('prod_stock'));
  for it in select (x->>'receipt_id')::bigint as id, (x->>'qty')::int as qty from jsonb_array_elements(p_sources) x loop
    select * into r from public.prod_receipts where id = it.id and batch_id is null;
    if not found then raise exception 'ไม่พบรายการรับ'; end if;
    v_left := public.prod_receipt_left(it.id);
    if it.qty is null or it.qty < 1 or it.qty > v_left then raise exception '% : ใช้ได้ 1 ถึง % ขวด', r.intake_no, v_left; end if;
    select l.variety_code into v_v from public.rnd_lots l where l.lot_id = r.lot_id;
    if v_var is null then v_var := v_v; elsif v_var is distinct from v_v then raise exception 'รายการที่เลือกต้องเป็นสายพันธุ์เดียวกัน'; end if;
    v_min := greatest(coalesce(v_min, r.received_on), r.received_on);
    v_sum := v_sum + it.qty;
  end loop;
  v_back := public.prod_check_date(p_on, v_min, 'วันที่รับ');
  if v_mo > 0 then
    v_mother := public.prod_new_batch(p_bu, p_on, 'mother', v_var, 'ขวด', v_mo, '6', 'C0', null, btrim(p_mother_medium), nullif(btrim(p_mother_size), ''), v_name, p_note, v_back);
  end if;
  if v_ro > 0 then
    v_root := public.prod_new_batch(p_bu, p_on, 'root', v_var, 'ขวด', v_ro, '10B', 'C0', null, btrim(p_medium), nullif(btrim(p_size), ''), v_name, p_note, v_back);
  end if;
  -- ส่วนแบ่งขวดต้นทางของ Batch แม่พันธุ์ ตามสัดส่วนขวดหลังตัด (ถ้ามี 2 Batch และใช้ ≥ 2 ขวด ให้ได้อย่างน้อยคนละ 1)
  if v_mother is null then v_share := 0;
  elsif v_root is null then v_share := v_sum;
  elsif v_sum < 2 then v_share := v_sum;
  else v_share := greatest(1, least(v_sum - 1, round(v_sum::numeric * v_mo / (v_mo + v_ro))::int));
  end if;
  v_rest := v_share;
  for it in select (x->>'receipt_id')::bigint as id, (x->>'qty')::int as qty, ord from jsonb_array_elements(p_sources) with ordinality t(x, ord) order by ord loop
    v_take := least(v_rest, it.qty);
    if v_take > 0 then insert into public.prod_batch_sources (batch_id, receipt_id, qty) values (v_mother, it.id, v_take); end if;
    v_rest := v_rest - v_take;
    if v_root is not null and it.qty - v_take > 0 then
      insert into public.prod_batch_sources (batch_id, receipt_id, qty) values (v_root, it.id, it.qty - v_take);
    end if;
  end loop;
  -- Batch ที่ไม่ได้ส่วนแบ่งขวดต้นทาง: แถว qty 0 บอกที่มา
  if v_root is not null and not exists (select 1 from public.prod_batch_sources where batch_id = v_root) then
    insert into public.prod_batch_sources (batch_id, receipt_id, qty)
    select v_root, (x->>'receipt_id')::bigint, 0 from jsonb_array_elements(p_sources) x;
  end if;
  perform public.prod_log(p_email, 'รับกล้าจาก R&D เข้ากระบวนการ', concat_ws(', ', v_mother, v_root),
    format('ใช้จากคลัง %s ขวด → ตัดแยกได้ %s ขวด (เร่งราก %s · แม่พันธุ์ %s) · %s', v_sum, v_mo + v_ro, v_ro, v_mo, to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('mother', v_mother, 'root', v_root, 'used', v_sum, 'backdated', v_back);
end $$;

revoke all on function public.prod_batch_from_rnd(text, text, date, jsonb, integer, integer, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.prod_batch_from_rnd(text, text, date, jsonb, integer, integer, text, text, text, text, text) to authenticated;
