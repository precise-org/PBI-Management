-- 0012_lab_lot_actions.sql — หน้ารายละเอียด Lot ของ /lab/: ย้ายขั้น / บันทึกขวดเสีย / ส่งมอบ
-- ต้องรันหลัง 0006 (rnd_*), 0008 (audit_log), 0009 (lab_resolve_email) — เพิ่มอย่างเดียว รันซ้ำได้
--
-- ขวดของ Lot หนึ่งอยู่ได้หลายขั้นพร้อมกัน ("ตำแหน่ง" = Cycle + ขั้น) — นับแบบสมุดบัญชี:
--   ยอดยกมา (lab_lot_opening)  + ขวดที่ได้จากการย้ายเข้า − ขวดที่นำมาย้ายออก − ขวดเสีย − ขวดที่ส่งมอบ (ไม่นับที่ถูกตีกลับ)
-- ยอดยกมา: แถวเดิม (created_at is null = ข้อมูลจาก Excel เก่า ไม่มีเลขขั้นต้นทาง) ถูกพับเป็นตำแหน่งเดียว ด้วยกติกาเดียวกับ
--   หน้าภาพรวม LAB เดิม — ขั้น = ขั้นปลายทางของการย้ายเดิมครั้งล่าสุด (ไม่มีการย้ายเดิม = ขั้นที่ 1),
--   ขวด = ขวดหลังย้ายเดิมครั้งล่าสุด (หรือขวดเริ่มต้น) − ขวดเสีย/ส่งมอบเดิมหลังวันนั้น
--   Lot ที่สร้างจากหน้า LAB ไม่มีแถวเดิม → ยอดยกมา = ขวดเริ่มต้นที่ขั้นที่ 1, Cycle C0
-- แถวที่บันทึกจากหน้า LAB มี created_at เสมอ (และ backdated เมื่อวันที่อ้างอิงไม่ใช่วันนี้)
--
-- ขั้นที่ 9 ไม่มี "ย้ายไปขั้นถัดไป" — ทางออกคือ ส่งมอบ หรือ "ทำ Sub-Culture" (เป็นต้นแม่พันธุ์ วนกลับขั้นที่ 6 ของ Cycle ถัดไป,
--   สูงสุด C3 ตามผังกระบวนการ) — 10A (คัดแม่พันธุ์) มีเฉพาะในข้อมูลเดิม ย้ายต่อได้แบบเดียวกัน
-- ปิด Lot: อัตโนมัติเมื่อขวดคงเหลือทั้ง Lot เป็น 0 — ผลตามรายการที่ทำให้ขวดหมด: ส่งมอบ = "สำเร็จ - ส่งมอบ/ออกนอก LAB ครบ",
--   ขวดเสีย = "ไม่สำเร็จ - ปนเปื้อนทั้งหมด" (ถ้าครั้งนั้นปนเปื้อน ≥ ครึ่ง) หรือ "ไม่สำเร็จ - ตายทั้งหมด"
--   — ยกเลิก Lot ที่ยังมีขวดต้องเลือกเหตุผลเอง (lab_close_lot)

alter table public.rnd_moves      add column if not exists to_cycle   text;          -- null = Cycle เดียวกับต้นทาง (ต่างกันเฉพาะ 9/10A → 6)
alter table public.rnd_moves      add column if not exists good_size  text;
alter table public.rnd_moves      add column if not exists new_size   text;
alter table public.rnd_moves      add column if not exists created_at timestamptz;
alter table public.rnd_moves      add column if not exists backdated  boolean not null default false;
alter table public.rnd_losses     add column if not exists created_at timestamptz;
alter table public.rnd_losses     add column if not exists backdated  boolean not null default false;
alter table public.rnd_deliveries add column if not exists created_at timestamptz;
alter table public.rnd_deliveries add column if not exists backdated  boolean not null default false;
alter table public.rnd_closures   add column if not exists created_at timestamptz;
alter table public.rnd_closures   add column if not exists auto       boolean not null default false;

-- ---------- ยอดยกมาของทุก Lot (หน้าเว็บอ่านได้ — ตารางต้นทางเป็น public read อยู่แล้ว) ----------
create or replace view public.lab_lot_opening with (security_invoker = true) as
with last_old as (
  select distinct on (m.lot_id) m.lot_id, m.cycle, m.moved_on, m.to_step,
         coalesce(m.new_bottles, m.good_bottles) as base, m.medium, m.new_size
    from public.rnd_moves m
   where m.created_at is null
   order by m.lot_id, m.moved_on desc, m.id desc
)
select l.lot_id,
       coalesce(o.cycle, 'C0')                               as cycle,
       case when o.lot_id is null then '1' else o.to_step end as step,
       greatest(0,
         coalesce(o.base, l.start_bottles, 0)
         - coalesce((select sum(x.bottles) from public.rnd_losses x
                      where x.lot_id = l.lot_id and x.created_at is null
                        and (case when o.lot_id is null then x.lost_on >= l.start_date else x.lost_on > o.moved_on end)), 0)
         - coalesce((select sum(d.sent_bottles) from public.rnd_deliveries d
                      where d.lot_id = l.lot_id and d.created_at is null and d.status <> 'ตีกลับ'
                        and (case when o.lot_id is null then d.sent_on >= l.start_date else d.sent_on > o.moved_on end)), 0)
       )                                                     as bottles,
       coalesce(o.moved_on, l.start_date)                    as since,
       coalesce(o.medium, l.start_medium)                    as medium,
       o.new_size                                            as size,
       (o.lot_id is not null)                                as from_old_moves
  from public.rnd_lots l
  left join last_old o on o.lot_id = l.lot_id;

grant select on public.lab_lot_opening to anon, authenticated;

-- ---------- ขวดคงเหลือ ณ ตำแหน่งหนึ่ง (ใช้ภายใน ตรวจก่อนบันทึก) ----------
create or replace function public.lab_position_balance(p_lot text, p_cycle text, p_step text)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select o.bottles from public.lab_lot_opening o
                    where o.lot_id = p_lot and o.cycle = p_cycle and o.step is not distinct from p_step), 0)
       + coalesce((select sum(m.new_bottles) from public.rnd_moves m
                    where m.lot_id = p_lot and m.created_at is not null
                      and coalesce(m.to_cycle, m.cycle) = p_cycle and m.to_step is not distinct from p_step), 0)
       - coalesce((select sum(m.good_bottles) from public.rnd_moves m
                    where m.lot_id = p_lot and m.created_at is not null
                      and m.cycle = p_cycle and m.from_step is not distinct from p_step), 0)
       - coalesce((select sum(x.bottles) from public.rnd_losses x
                    where x.lot_id = p_lot and x.created_at is not null
                      and x.cycle = p_cycle and x.step is not distinct from p_step), 0)
       - coalesce((select sum(d.sent_bottles) from public.rnd_deliveries d
                    where d.lot_id = p_lot and d.created_at is not null and d.status <> 'ตีกลับ'
                      and d.cycle = p_cycle and d.from_step is not distinct from p_step), 0);
$$;
revoke all on function public.lab_position_balance(text, text, text) from public, anon, authenticated;

-- ขวดคงเหลือทั้ง Lot (ทุกตำแหน่งรวมกัน)
create or replace function public.lab_lot_balance(p_lot text)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(o.bottles) from public.lab_lot_opening o where o.lot_id = p_lot), 0)
       + coalesce((select sum(m.new_bottles) - sum(m.good_bottles) from public.rnd_moves m
                    where m.lot_id = p_lot and m.created_at is not null), 0)
       - coalesce((select sum(x.bottles) from public.rnd_losses x where x.lot_id = p_lot and x.created_at is not null), 0)
       - coalesce((select sum(d.sent_bottles) from public.rnd_deliveries d
                    where d.lot_id = p_lot and d.created_at is not null and d.status <> 'ตีกลับ'), 0);
$$;
revoke all on function public.lab_lot_balance(text) from public, anon, authenticated;

-- เรียกท้าย lab_record_loss / lab_deliver: ขวดทั้ง Lot หมด → ปิด Lot อัตโนมัติด้วยผล p_result (คืน result หรือ null ถ้ายังไม่หมด)
create or replace function public.lab_auto_close(p_email text, p_lot text, p_on date, p_step text, p_result text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_result text := p_result;
begin
  if public.lab_lot_balance(p_lot) > 0 or exists (select 1 from public.rnd_closures where lot_id = p_lot) then return null; end if;
  insert into public.rnd_closures (lot_id, closed_on, last_step, result, remaining, approver, note, created_at, auto)
  values (p_lot, p_on, p_step, v_result, 0, 'ระบบ (ปิดอัตโนมัติ)', 'ขวดคงเหลือทั้ง Lot เป็น 0', now(), true);
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (p_email, 'lab_email', 'lab', 'ปิด Lot อัตโนมัติ', p_lot, v_result || ' · ' || to_char(p_on, 'DD/MM/YYYY'));
  return v_result;
end;
$$;
revoke all on function public.lab_auto_close(text, text, date, text, text) from public, anon, authenticated;

-- ---------- ตรวจร่วมของทุก action: อีเมล, Lot, วันที่, ขวดพอ — คืนชื่อผู้บันทึก ----------
create or replace function public.lab_assert_action(p_email text, p_bu text, p_lot text, p_cycle text, p_step text,
                                                    p_on date, p_need numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_start date; v_have numeric;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  v_name := public.lab_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  select start_date into v_start from public.rnd_lots where lot_id = p_lot;
  if not found then raise exception 'ไม่พบ Lot %', coalesce(p_lot, ''); end if;
  if exists (select 1 from public.rnd_closures where lot_id = p_lot) then raise exception 'Lot นี้ปิดแล้ว'; end if;
  if p_cycle is null or p_cycle !~ '^C\d+$' then raise exception 'Cycle ไม่ถูกต้อง'; end if;
  if p_on is null then raise exception 'กรุณาระบุวันที่'; end if;
  if p_on > v_today then raise exception 'วันที่ต้องไม่เกินวันนี้'; end if;
  if p_on < v_start then raise exception 'วันที่ต้องไม่ก่อนวันเริ่มเพาะของ Lot (%)', to_char(v_start, 'DD/MM/YYYY'); end if;
  if p_need is null or p_need <= 0 or p_need <> trunc(p_need) then raise exception 'จำนวนขวดต้องเป็นจำนวนเต็มมากกว่า 0'; end if;
  -- กันสองคนบันทึก Lot เดียวกันพร้อมกันจนขวดติดลบ
  perform pg_advisory_xact_lock(hashtext('rnd_lot:' || p_lot));
  v_have := public.lab_position_balance(p_lot, p_cycle, p_step);
  if p_need > v_have then
    raise exception 'ขั้นนี้มีอยู่ % ขวด — บันทึก % ขวดไม่ได้', v_have, p_need;
  end if;
  return v_name;
end;
$$;
revoke all on function public.lab_assert_action(text, text, text, text, text, date, numeric) from public, anon, authenticated;

-- ---------- ย้ายขั้น ----------
-- ปกติย้ายไปขั้นถัดไปในห้อง LAB (1–9) — จากขั้นที่ 9 (หรือ 10A ข้อมูลเดิม) ไปได้ที่เดียวคือขั้นที่ 6 ของ Cycle ถัดไป
-- ("ทำ Sub-Culture" = เป็นต้นแม่พันธุ์วนลูป) ไม่เกิน C3
create or replace function public.lab_move_step(
  p_email text, p_bu text, p_lot text, p_cycle text, p_from_step text, p_to_step text, p_moved_on date,
  p_good int, p_good_size text, p_new int, p_new_size text, p_medium text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_to_cycle text; v_back boolean;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_order text[] := array['1','2','3','4','5','6','7','8','9'];
begin
  v_name := public.lab_assert_action(v_email, p_bu, p_lot, p_cycle, p_from_step, p_moved_on, p_good);
  if p_to_step is null or not (p_to_step = any(v_order)) then raise exception 'ขั้นปลายทางไม่ถูกต้อง'; end if;
  if p_from_step in ('9', '10A') then
    if p_to_step <> '6' then raise exception 'จากขั้นที่ % ทำได้เฉพาะ Sub-Culture กลับไปขั้นที่ 6 (Cycle ถัดไป)', p_from_step; end if;
    if substring(p_cycle from 2)::int >= 3 then raise exception 'Cycle % เป็นรอบสุดท้ายแล้ว — วนกลับขั้นที่ 6 อีกไม่ได้', p_cycle; end if;
    v_to_cycle := 'C' || (substring(p_cycle from 2)::int + 1);
  elsif p_from_step is not null and p_from_step = any(v_order)
        and array_position(v_order, p_to_step) <= array_position(v_order, p_from_step) then
    raise exception 'ย้ายได้เฉพาะไปขั้นถัดไป';
  end if;
  if p_new is null or p_new <= 0 then raise exception 'จำนวนขวดที่ได้ต้องมากกว่า 0'; end if;
  if p_good_size is null or p_good_size not in ('4 oz', '8 oz', '12 oz')
     or p_new_size is null or p_new_size not in ('4 oz', '8 oz', '12 oz') then
    raise exception 'กรุณาเลือกขนาดขวด';
  end if;
  if nullif(btrim(p_medium), '') is not null and not exists (select 1 from public.rnd_media where name = p_medium) then
    raise exception 'ไม่พบสูตรอาหาร %', p_medium;
  end if;
  v_back := p_moved_on <> v_today;

  insert into public.rnd_moves (lot_id, cycle, moved_on, from_step, to_step, to_cycle, good_bottles, good_size,
                                new_bottles, new_size, medium, recorder, created_at, backdated)
  values (p_lot, p_cycle, p_moved_on, p_from_step, p_to_step, v_to_cycle, p_good, p_good_size,
          p_new, p_new_size, nullif(btrim(p_medium), ''), v_name, now(), v_back);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ย้ายขั้น', p_lot,
          format('%s ขั้น %s → %s ขั้น %s · %s ขวด (%s) → %s ขวด (%s) · %s%s%s',
                 p_cycle, coalesce(p_from_step, '?'), coalesce(v_to_cycle, p_cycle), p_to_step,
                 p_good, p_good_size, p_new, p_new_size, to_char(p_moved_on, 'DD/MM/YYYY'),
                 coalesce(' · ' || nullif(btrim(p_medium), ''), ''),
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));
  return jsonb_build_object('to_cycle', coalesce(v_to_cycle, p_cycle), 'backdated', v_back);
end;
$$;

-- ---------- บันทึกขวดเสีย (หลายสาเหตุในครั้งเดียว = หลายแถว) ----------
create or replace function public.lab_record_loss(
  p_email text, p_bu text, p_lot text, p_cycle text, p_step text, p_lost_on date, p_items jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_back boolean; v_total numeric; v_contam numeric; it record;
  v_types text[] := array['ปนเปื้อน - เชื้อรา', 'ปนเปื้อน - แบคทีเรีย', 'ปนเปื้อน - ไม่ระบุเชื้อ', 'ตาย / สีน้ำตาล',
                          'ไม่เจริญเติบโต', 'ขวดแตก / อุบัติเหตุ', 'อื่นๆ (ระบุในหมายเหตุ)'];
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'กรุณาระบุสาเหตุและจำนวนขวด';
  end if;
  for it in select x.type, x.bottles from jsonb_to_recordset(p_items) as x(type text, bottles numeric) loop
    if it.type is null or not (it.type = any(v_types)) then raise exception 'สาเหตุไม่ถูกต้อง: %', coalesce(it.type, '(ว่าง)'); end if;
    if it.bottles is null or it.bottles <= 0 or it.bottles <> trunc(it.bottles) then
      raise exception 'จำนวนขวดของ "%" ต้องเป็นจำนวนเต็มมากกว่า 0', it.type;
    end if;
  end loop;
  select sum(x.bottles), coalesce(sum(x.bottles) filter (where x.type like 'ปนเปื้อน%'), 0) into v_total, v_contam
    from jsonb_to_recordset(p_items) as x(type text, bottles numeric);
  v_name := public.lab_assert_action(v_email, p_bu, p_lot, p_cycle, p_step, p_lost_on, v_total);
  v_back := p_lost_on <> v_today;

  insert into public.rnd_losses (lot_id, cycle, lost_on, step, loss_type, bottles, recorder, created_at, backdated)
  select p_lot, p_cycle, p_lost_on, p_step, x.type, x.bottles, v_name, now(), v_back
    from jsonb_to_recordset(p_items) as x(type text, bottles numeric);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'บันทึกขวดเสีย', p_lot,
          format('%s ขั้น %s · %s · รวม %s ขวด (%s)%s', p_cycle, coalesce(p_step, '?'), to_char(p_lost_on, 'DD/MM/YYYY'), v_total,
                 (select string_agg(x.type || ' ' || x.bottles, ', ') from jsonb_to_recordset(p_items) as x(type text, bottles numeric)),
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));
  return jsonb_build_object('total', v_total, 'contamination', v_contam, 'backdated', v_back,
                            'closed', public.lab_auto_close(v_email, p_lot, p_lost_on, p_cycle || ' ขั้น ' || coalesce(p_step, '?'),
                              case when v_contam * 2 >= v_total then 'ไม่สำเร็จ - ปนเปื้อนทั้งหมด' else 'ไม่สำเร็จ - ตายทั้งหมด' end));
end;
$$;

-- ---------- ส่งมอบให้ Production ----------
-- เลขที่ใบส่งมอบ DL-YYMM-NNN (ตามเดือนของวันที่ส่งมอบ) ระบบออกให้; สถานะเริ่มต้น "รอ Production ยืนยันรับ"
create or replace function public.lab_deliver(
  p_email text, p_bu text, p_lot text, p_cycle text, p_step text, p_sent_on date, p_bottles int
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_back boolean; v_prefix text; v_seq int; v_no text;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  v_name := public.lab_assert_action(v_email, p_bu, p_lot, p_cycle, p_step, p_sent_on, p_bottles);
  v_back := p_sent_on <> v_today;
  v_prefix := 'DL-' || to_char(p_sent_on, 'YYMM') || '-';
  perform pg_advisory_xact_lock(hashtext('rnd_delivery_no:' || v_prefix));
  select coalesce(max(substring(delivery_no from '-(\d+)$')::int), 0) + 1 into v_seq
    from public.rnd_deliveries where delivery_no like v_prefix || '%' and delivery_no ~ '^DL-\d{4}-\d+$';
  v_no := v_prefix || lpad(v_seq::text, 3, '0');

  insert into public.rnd_deliveries (delivery_no, lot_id, cycle, sent_on, from_step, sent_bottles, sender, status,
                                     created_at, backdated)
  values (v_no, p_lot, p_cycle, p_sent_on, p_step, p_bottles, v_name, 'รอ Production ยืนยันรับ', now(), v_back);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ส่งมอบ', p_lot,
          format('%s · %s ขั้น %s · %s ขวด · %s%s', v_no, p_cycle, coalesce(p_step, '?'), p_bottles,
                 to_char(p_sent_on, 'DD/MM/YYYY'), case when v_back then ' · บันทึกย้อนหลัง' else '' end));
  return jsonb_build_object('delivery_no', v_no, 'backdated', v_back,
                            'closed', public.lab_auto_close(v_email, p_lot, p_sent_on, p_cycle || ' ขั้น ' || coalesce(p_step, '?'),
                              'สำเร็จ - ส่งมอบ/ออกนอก LAB ครบ'));
end;
$$;

-- ---------- ปิด Lot (ยกเลิก Lot ที่ยังมีขวด — ต้องเลือกเหตุผล) ----------
create or replace function public.lab_close_lot(
  p_email text, p_bu text, p_lot text, p_closed_on date, p_result text, p_approver text, p_note text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_start date; v_left numeric; v_steps text;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  v_name := public.lab_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  select start_date into v_start from public.rnd_lots where lot_id = p_lot;
  if not found then raise exception 'ไม่พบ Lot %', coalesce(p_lot, ''); end if;
  perform pg_advisory_xact_lock(hashtext('rnd_lot:' || p_lot));
  if exists (select 1 from public.rnd_closures where lot_id = p_lot) then raise exception 'Lot นี้ปิดแล้ว'; end if;
  if p_closed_on is null then raise exception 'กรุณาระบุวันที่ปิด Lot'; end if;
  if p_closed_on > v_today then raise exception 'วันที่ต้องไม่เกินวันนี้'; end if;
  if p_closed_on < v_start then raise exception 'วันที่ต้องไม่ก่อนวันเริ่มเพาะของ Lot (%)', to_char(v_start, 'DD/MM/YYYY'); end if;
  if p_result is null or p_result not in ('ไม่สำเร็จ - ไม่ตรงพันธุ์', 'ยุติโดยหัวหน้างาน', 'อื่นๆ (ระบุในหมายเหตุ)') then
    raise exception 'กรุณาเลือกเหตุผลที่ปิด Lot';
  end if;
  if nullif(btrim(p_approver), '') is null then raise exception 'กรุณาระบุผู้อนุมัติ'; end if;
  if p_result like 'อื่นๆ%' and nullif(btrim(p_note), '') is null then raise exception 'กรุณาระบุเหตุผลในหมายเหตุ'; end if;
  v_left := public.lab_lot_balance(p_lot);
  -- ตำแหน่งที่ยังมีขวดตอนปิด เช่น "C0 ขั้น 1, C1 ขั้น 6"
  select string_agg(k.cycle || ' ขั้น ' || coalesce(k.step, '?'), ', ' order by k.cycle, k.step) into v_steps
    from (select o.cycle, o.step from public.lab_lot_opening o where o.lot_id = p_lot
          union select coalesce(m.to_cycle, m.cycle), m.to_step from public.rnd_moves m where m.lot_id = p_lot and m.created_at is not null) k
   where public.lab_position_balance(p_lot, k.cycle, k.step) > 0;

  insert into public.rnd_closures (lot_id, closed_on, last_step, result, remaining, approver, note, created_at, auto)
  values (p_lot, p_closed_on, v_steps, p_result, v_left, btrim(p_approver), nullif(btrim(p_note), ''), now(), false);
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ปิด Lot', p_lot,
          format('%s · %s · คงเหลือ %s ขวด · ผู้อนุมัติ %s%s%s', p_result, to_char(p_closed_on, 'DD/MM/YYYY'), v_left, btrim(p_approver),
                 coalesce(' · ' || nullif(btrim(p_note), ''), ''), case when p_closed_on <> v_today then ' · บันทึกย้อนหลัง' else '' end));
  return jsonb_build_object('result', p_result, 'remaining', v_left);
end;
$$;

revoke all on function public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text) from public;
revoke all on function public.lab_record_loss(text, text, text, text, text, date, jsonb) from public;
revoke all on function public.lab_deliver(text, text, text, text, text, date, int) from public;
revoke all on function public.lab_close_lot(text, text, text, date, text, text, text) from public;
grant execute on function public.lab_close_lot(text, text, text, date, text, text, text) to anon, authenticated;
grant execute on function public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text) to anon, authenticated;
grant execute on function public.lab_record_loss(text, text, text, text, text, date, jsonb) to anon, authenticated;
grant execute on function public.lab_deliver(text, text, text, text, text, date, int) to anon, authenticated;
