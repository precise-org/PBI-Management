-- 0022_prod_partial_receipts.sql — ใบส่งมอบ 1 ใบแบ่งรับเข้าหลาย Batch / ทยอยรับคนละวันได้ (ผู้ใช้สั่ง 2026-10-20)
-- เดิม: รับ 1 ครั้งต่อใบ → ใบปิดทันที (รับจริงน้อยกว่าที่ส่ง = เสียตอนรับ), 1 ใบอยู่ได้ Batch เดียว (rnd_deliveries.batch_id)
-- ใหม่:
--   - ตาราง prod_receipts = การรับแต่ละครั้ง (ใบส่งมอบ + Lot → Batch, จำนวน, วันที่) — 1 ใบมีได้หลายแถว หลาย Batch
--   - สถานะใบเพิ่ม 'Production รับบางส่วน' = รับไปแล้วบางส่วน ยังรอรับส่วนที่เหลือ
--   - ใบปิด ('Production รับแล้ว') เมื่อ รับครบเท่าที่ส่ง / ผู้รับติ๊ก "ปิดใบ" ตอนรับ / กดปิดใบภายหลัง (prod_close_slip)
--     ส่วนที่ไม่ได้รับของใบที่ปิดแล้ว = เสียตอนรับ (ไม่คืน R&D — เหมือนเดิม)
--   - รับเข้า Batch ใหม่ หรือเติมเข้า Batch ที่มีอยู่แล้วได้ (p_batch)
--   - ตีกลับได้เฉพาะใบที่ยังไม่ได้รับเลย (ขวดกลับ Lot ทั้งใบ — เหมือนเดิม)
--   - rnd_deliveries.received_bottles = ยอดรับสะสม, received_on = วันที่รับครั้งล่าสุด, batch_id = Batch ของการรับครั้งล่าสุด (เก็บไว้ให้โค้ดเดิมอ่านได้)
-- ledger ของหน้า LAB ไม่เปลี่ยน (นับทุกใบที่ไม่ใช่ 'ตีกลับ' เต็มจำนวนที่ส่ง)
-- รันซ้ำได้

alter table public.rnd_deliveries drop constraint if exists rnd_deliveries_status_check;
alter table public.rnd_deliveries add constraint rnd_deliveries_status_check
  check (status in ('รอ Production ยืนยันรับ', 'Production รับบางส่วน', 'Production รับแล้ว', 'ตีกลับ'));

create table if not exists public.prod_receipts (
  id          bigserial primary key,
  delivery_no text not null,
  lot_id      text not null,
  batch_id    text not null references public.prod_batches(batch_id),
  received_on date not null,
  received    integer not null check (received > 0),
  receiver    text,
  note        text,
  created_at  timestamptz not null default now(),
  backdated   boolean not null default false,
  foreign key (delivery_no, lot_id) references public.rnd_deliveries(delivery_no, lot_id)
);
create index if not exists prod_receipts_slip_idx  on public.prod_receipts (delivery_no, lot_id);
create index if not exists prod_receipts_batch_idx on public.prod_receipts (batch_id);
alter table public.prod_receipts enable row level security;
drop policy if exists prod_receipts_read on public.prod_receipts;
create policy prod_receipts_read on public.prod_receipts for select using (true);

-- ย้ายการรับเดิม (1 ใบ = 1 Batch) เข้าตารางใหม่ — เฉพาะใบที่ยังไม่มีแถว
insert into public.prod_receipts (delivery_no, lot_id, batch_id, received_on, received, receiver, created_at, backdated)
select d.delivery_no, d.lot_id, d.batch_id, coalesce(d.received_on, b.received_on), coalesce(d.received_bottles, d.sent_bottles),
       d.receiver, coalesce(d.reviewed_at, b.created_at, now()), coalesce(b.backdated, false)
  from public.rnd_deliveries d join public.prod_batches b on b.batch_id = d.batch_id
 where d.batch_id is not null and coalesce(d.received_bottles, d.sent_bottles) > 0
   and not exists (select 1 from public.prod_receipts r where r.delivery_no = d.delivery_no and r.lot_id = d.lot_id);

-- ---------- รับเข้า Batch ----------
-- p_items = [{delivery_no, lot_id, received, close}] — ใบต้องสถานะ 'รอ…' หรือ 'รับบางส่วน', 1 ≤ received ≤ ที่ยังไม่ได้รับ
--   close = true → ปิดใบหลังรับครั้งนี้ (ส่วนที่เหลือเป็นของเสียตอนรับ); รับครบเท่าที่ส่ง = ปิดเองเสมอ
-- p_batch = null → สร้าง Batch ใหม่ (PB-YYMM-NNN ตามเดือนวันที่รับ), ไม่ null → เติมเข้า Batch นั้น
drop function if exists public.prod_receive(text, text, date, jsonb, text);
create or replace function public.prod_receive(p_email text, p_bu text, p_received_on date, p_items jsonb, p_note text,
                                               p_batch text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_back boolean; v_prefix text; v_seq int; v_id text; v_new boolean;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  it record; d public.rnd_deliveries%rowtype; b public.prod_batches%rowtype;
  v_had numeric; v_left numeric; v_total numeric; v_close boolean;
  v_got numeric := 0; v_closed int := 0; v_list text[] := '{}';
begin
  v_name := public.prod_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล Production'; end if;
  if p_received_on is null then raise exception 'กรุณาระบุวันที่รับ'; end if;
  if p_received_on > v_today then raise exception 'วันที่รับต้องไม่เกินวันนี้'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'เลือกใบส่งมอบอย่างน้อย 1 ใบ';
  end if;
  if (select count(*) from (select distinct x->>'delivery_no', x->>'lot_id' from jsonb_array_elements(p_items) x) y)
     <> jsonb_array_length(p_items) then
    raise exception 'เลือกใบส่งมอบซ้ำ';
  end if;
  perform pg_advisory_xact_lock(hashtext('rnd_delivery_review'));

  v_new := nullif(btrim(p_batch), '') is null;
  if not v_new then
    select * into b from public.prod_batches where batch_id = btrim(p_batch) and bu = p_bu;
    if not found then raise exception 'ไม่พบ Batch %', btrim(p_batch); end if;
  end if;

  for it in select x->>'delivery_no' as no, x->>'lot_id' as lot, x->>'received' as got from jsonb_array_elements(p_items) x loop
    select * into d from public.rnd_deliveries where delivery_no = it.no and lot_id = it.lot for update;
    if not found then raise exception 'ไม่พบใบส่งมอบ % (%)', coalesce(it.no, ''), coalesce(it.lot, ''); end if;
    if d.status not in ('รอ Production ยืนยันรับ', 'Production รับบางส่วน') then
      raise exception 'ใบส่งมอบ % สถานะ "%" แล้ว', d.delivery_no, d.status;
    end if;
    select coalesce(sum(received), 0) into v_had from public.prod_receipts where delivery_no = d.delivery_no and lot_id = d.lot_id;
    v_left := d.sent_bottles - v_had;
    if it.got is null or it.got !~ '^\d+$' then raise exception 'ใบ %: จำนวนที่รับต้องเป็นจำนวนเต็ม', d.delivery_no; end if;
    if it.got::numeric < 1 then raise exception 'ใบ %: จำนวนที่รับต้องมากกว่า 0', d.delivery_no; end if;
    if it.got::numeric > v_left then raise exception 'ใบ %: รับได้อีกไม่เกิน % ขวด', d.delivery_no, v_left; end if;
    if p_received_on < d.sent_on then
      raise exception 'วันที่รับต้องไม่ก่อนวันที่ส่งของใบ % (%)', d.delivery_no, to_char(d.sent_on, 'DD/MM/YYYY');
    end if;
  end loop;

  v_back := p_received_on <> v_today;
  if v_new then
    v_prefix := 'PB-' || to_char(p_received_on, 'YYMM') || '-';
    perform pg_advisory_xact_lock(hashtext('prod_batch_no:' || v_prefix));
    select coalesce(max(substring(batch_id from '-(\d+)$')::int), 0) + 1 into v_seq
      from public.prod_batches where batch_id like v_prefix || '%' and batch_id ~ '^PB-\d{4}-\d+$';
    v_id := v_prefix || lpad(v_seq::text, 3, '0');
    insert into public.prod_batches (batch_id, bu, received_on, receiver, note, created_at, backdated)
    values (v_id, p_bu, p_received_on, v_name, nullif(btrim(p_note), ''), now(), v_back);
  else
    v_id := b.batch_id;
  end if;

  for it in select x->>'delivery_no' as no, x->>'lot_id' as lot, (x->>'received')::numeric as got,
                   coalesce((x->>'close')::boolean, false) as cl
              from jsonb_array_elements(p_items) x loop
    select * into d from public.rnd_deliveries where delivery_no = it.no and lot_id = it.lot;
    insert into public.prod_receipts (delivery_no, lot_id, batch_id, received_on, received, receiver, note, backdated)
    values (it.no, it.lot, v_id, p_received_on, it.got, v_name, nullif(btrim(p_note), ''), v_back);
    select sum(received) into v_total from public.prod_receipts where delivery_no = it.no and lot_id = it.lot;
    v_close := it.cl or v_total >= d.sent_bottles;
    update public.rnd_deliveries
       set status = case when v_close then 'Production รับแล้ว' else 'Production รับบางส่วน' end,
           received_on = p_received_on, received_bottles = v_total, receiver = v_name, batch_id = v_id, reviewed_at = now()
     where delivery_no = it.no and lot_id = it.lot;
    v_got := v_got + it.got;
    if v_close then v_closed := v_closed + 1; end if;
    v_list := v_list || (it.no || ' ' || it.lot || ' ' || it.got || ' ขวด' ||
      case when v_close then ' (ปิดใบ · รับรวม ' || v_total || '/' || d.sent_bottles || ')'
           else ' (รับรวม ' || v_total || '/' || d.sent_bottles || ' · รอรับส่วนที่เหลือ)' end);
  end loop;

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'account', 'production', case when v_new then 'รับเข้า Batch' else 'รับเพิ่มเข้า Batch' end, v_id,
          format('%s ใบ · รับ %s ขวด · %s%s%s · %s', jsonb_array_length(p_items), v_got,
                 to_char(p_received_on, 'DD/MM/YYYY'), case when v_back then ' · บันทึกย้อนหลัง' else '' end,
                 case when nullif(btrim(p_note), '') is not null then ' · หมายเหตุ: ' || btrim(p_note) else '' end,
                 array_to_string(v_list, ', ')));
  return jsonb_build_object('batch_id', v_id, 'new_batch', v_new, 'backdated', v_back, 'received', v_got, 'closed', v_closed);
end;
$$;
revoke all on function public.prod_receive(text, text, date, jsonb, text, text) from public, anon;
grant execute on function public.prod_receive(text, text, date, jsonb, text, text) to authenticated;

-- ---------- ปิดใบที่รับไม่ครบ (ส่วนที่เหลือเป็นของเสียตอนรับ) ----------
create or replace function public.prod_close_slip(p_email text, p_bu text, p_delivery_no text, p_lot text, p_on date, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email));
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  d public.rnd_deliveries%rowtype; v_had numeric;
begin
  v_name := public.prod_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_on is null then raise exception 'กรุณาระบุวันที่'; end if;
  if p_on > v_today then raise exception 'วันที่ต้องไม่เกินวันนี้'; end if;
  perform pg_advisory_xact_lock(hashtext('rnd_delivery_review'));
  select * into d from public.rnd_deliveries where delivery_no = p_delivery_no and lot_id = p_lot for update;
  if not found then raise exception 'ไม่พบใบส่งมอบ % (%)', coalesce(p_delivery_no, ''), coalesce(p_lot, ''); end if;
  if d.status <> 'Production รับบางส่วน' then
    raise exception 'ปิดใบได้เฉพาะใบที่รับไปบางส่วนแล้ว (ใบนี้สถานะ "%")', d.status;
  end if;
  select coalesce(sum(received), 0) into v_had from public.prod_receipts where delivery_no = d.delivery_no and lot_id = d.lot_id;
  if p_on < d.sent_on then raise exception 'วันที่ปิดใบต้องไม่ก่อนวันที่ส่ง (%)', to_char(d.sent_on, 'DD/MM/YYYY'); end if;
  update public.rnd_deliveries
     set status = 'Production รับแล้ว', received_bottles = v_had, reviewed_at = now(),
         note = coalesce(nullif(btrim(p_note), ''), note)
   where delivery_no = d.delivery_no and lot_id = d.lot_id;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'account', 'production', 'ปิดใบส่งมอบ (รับไม่ครบ)', d.lot_id,
          format('%s · รับรวม %s จากที่ส่ง %s ขวด · เสียตอนรับ %s ขวด · %s%s', d.delivery_no, v_had, d.sent_bottles,
                 d.sent_bottles - v_had, to_char(p_on, 'DD/MM/YYYY'),
                 case when nullif(btrim(p_note), '') is not null then ' · ' || btrim(p_note) else '' end));
  return jsonb_build_object('delivery_no', d.delivery_no, 'received', v_had, 'lost', d.sent_bottles - v_had);
end;
$$;
revoke all on function public.prod_close_slip(text, text, text, text, date, text) from public, anon;
grant execute on function public.prod_close_slip(text, text, text, text, date, text) to authenticated;
