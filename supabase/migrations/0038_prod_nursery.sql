-- 0038_prod_nursery.sql — Production นอกห้อง LAB (BU102): จัดการกล้าไผ่ + จัดการวัสดุปลูก (Session Data Entry, ผู้ใช้สั่ง 2026-11-27)
-- กติกาที่ผู้ใช้กำหนด:
--   - การรับเข้า = ตรวจว่าของที่มาส่งผ่านเกณฑ์ → เข้า "สต็อกรับเข้า" (ยังไม่ใช่ Batch) มี 2 ทาง
--       รับจาก R&D  = ใบส่งมอบจาก LAB (rnd_deliveries) → แถว prod_receipts ที่ batch_id ว่าง + intake_no RR-YYMM-NNN
--       รับจาก Supplier = prod_supplier_intakes (RS-YYMM-NNN)
--   - Batch (prod_batches, PB-YYMM-NNN) ตั้งเมื่อนำสต็อกรับเข้าไปใช้ — รวมหลายรายการรับได้
--       จาก R&D: แบ่งแม่พันธุ์ (Batch ประเภท mother เริ่มขั้นที่ 6) / เร่งราก (Batch root เริ่มขั้นที่ 10B) — 1 ครั้งได้สูงสุด 2 Batch
--       จาก Supplier: เปลี่ยนถุง (Batch bag เริ่มขั้นที่ 14 หรือ 15)
--   - แม่พันธุ์ของ Production ทำในห้อง LAB ของ Production: Sub-culture ขั้นที่ 6→7→8→9, วนจากขั้นที่ 9 กลับขั้นที่ 6 รอบถัดไป (ถึง C3)
--       เลือกสูตรอาหารทุกครั้งที่ย้ายขั้น; แบ่งไปเร่งรากได้ตั้งแต่ขั้นที่ 6 → ตั้ง Batch เร่งรากใหม่
--   - กิจกรรมของ Batch (prod_batch_events): ย้ายขั้น / ต้นตาย / ดูแล / ตรวจการเติบโต — ย้ายขั้นย้ายทั้ง Batch
--   - วัสดุปลูก: สต็อก (prod_materials + prod_material_moves) / ใบเบิก (prod_requisitions) — อนุมัติโดยหัวหน้าการผลิต (สิทธิ์ใหม่ prod_approve)
--   - Batch เดิมช่วงทดสอบ (รับแล้วเป็น Batch ทันที, ก่อน 0038) = ประเภท legacy
-- GRANT: ตารางอ่านได้เฉพาะ authenticated (ไม่ใช่ข้อมูลสาธารณะ) — เขียนผ่าน RPC เท่านั้น; ฟังก์ชันทุกตัว revoke จาก public/anon/authenticated ก่อน
-- รันซ้ำได้

-- ---------- 1) สิทธิ์ prod_approve ----------
alter table public.app_role_perms drop constraint if exists app_role_perms_perm_check;
alter table public.app_role_perms add constraint app_role_perms_perm_check
  check (perm in ('org_edit','process_edit','lab_entry','lab_recipe','prod_entry','prod_approve','plan_edit','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB'
    when 'lab_recipe' then 'ตั้งสูตรอาหาร LAB'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'prod_approve' then 'อนุมัติ Production (หัวหน้าการผลิต)'
    when 'plan_edit' then 'แก้แผนการผลิต / จัดการเจ้าหน้าที่'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ---------- 2) ตาราง ----------
-- 2.1 รับจาก R&D: prod_receipts แถวใหม่ไม่มี Batch (ตั้งทีหลัง) — received = ผ่านเกณฑ์เข้าสต็อก, rejected = ไม่ผ่านเกณฑ์
alter table public.prod_receipts alter column batch_id drop not null;
alter table public.prod_receipts add column if not exists intake_no text;
alter table public.prod_receipts add column if not exists rejected integer not null default 0 check (rejected >= 0);
alter table public.prod_receipts add column if not exists reject_reason text;
alter table public.prod_receipts drop constraint if exists prod_receipts_received_check;
alter table public.prod_receipts add constraint prod_receipts_received_check check (received >= 0 and received + rejected > 0);
create unique index if not exists prod_receipts_intake_no_idx on public.prod_receipts (intake_no) where intake_no is not null;

-- 2.2 รับจาก Supplier
create table if not exists public.prod_supplier_intakes (
  intake_no     text primary key,              -- RS-YYMM-NNN (เดือนของวันที่รับ)
  bu            text not null default 'BU102',
  received_on   date not null,
  supplier      text not null,
  variety       text not null,                 -- รหัสในทะเบียนสายพันธุ์ หรือชื่อที่พิมพ์เอง
  sent_qty      integer not null check (sent_qty > 0),   -- จำนวนที่มาส่ง (ต้น)
  rejected      integer not null default 0 check (rejected >= 0),
  reject_reason text,
  unit_cost     numeric check (unit_cost is null or unit_cost >= 0),
  receiver      text not null,
  note          text,
  created_at    timestamptz not null default now(),
  backdated     boolean not null default false,
  check (rejected <= sent_qty)
);

-- 2.3 Batch
alter table public.prod_batches add column if not exists kind text not null default 'legacy';
alter table public.prod_batches drop constraint if exists prod_batches_kind_check;
alter table public.prod_batches add constraint prod_batches_kind_check check (kind in ('legacy','mother','root','bag'));
alter table public.prod_batches add column if not exists variety    text;
alter table public.prod_batches add column if not exists unit       text;        -- ขวด / ต้น
alter table public.prod_batches add column if not exists start_qty  integer;
alter table public.prod_batches add column if not exists start_step text;
alter table public.prod_batches add column if not exists start_cycle text;
alter table public.prod_batches add column if not exists parent_batch text references public.prod_batches(batch_id);
alter table public.prod_batches add column if not exists medium     text;        -- สูตรอาหารตอนตั้ง (แม่พันธุ์/เร่งราก ถ้ามี)
alter table public.prod_batches add column if not exists bottle_size text;
-- received_on ของ Batch ใหม่ = วันที่ตั้ง Batch, receiver = ผู้ตั้ง

create table if not exists public.prod_batch_sources (
  id           bigserial primary key,
  batch_id     text not null references public.prod_batches(batch_id),
  receipt_id   bigint references public.prod_receipts(id),            -- รับจาก R&D
  intake_no    text references public.prod_supplier_intakes(intake_no), -- รับจาก Supplier
  parent_batch text references public.prod_batches(batch_id),         -- แบ่งจาก Batch แม่พันธุ์
  qty          integer not null check (qty >= 0),
  lost         integer not null default 0 check (lost >= 0),          -- เสียตอนตั้ง Batch (หักจากต้นทาง แต่ไม่เข้า Batch)
  check (qty + lost > 0),
  check (num_nonnulls(receipt_id, intake_no, parent_batch) = 1)
);
create index if not exists prod_batch_sources_batch_idx on public.prod_batch_sources (batch_id);

create table if not exists public.prod_batch_events (
  id          bigserial primary key,
  batch_id    text not null references public.prod_batches(batch_id),
  kind        text not null check (kind in ('move','loss','care','audit')),
  on_date     date not null,
  from_step   text, to_step text, from_cycle text, to_cycle text,
  qty_in      integer,          -- move: จำนวนที่นำมาย้าย (ทั้ง Batch)
  qty_out     integer,          -- move: จำนวนที่ได้ในขั้นใหม่
  lost        integer,          -- move: ตายระหว่างย้าย / loss: จำนวนที่ตาย
  cause       text,             -- loss
  medium      text, bottle_size text,
  topic       text, hours numeric,             -- care
  detail      jsonb,            -- audit: [{name, value, pass}]
  passed      boolean,          -- audit: ผ่านทุกเกณฑ์
  recorder    text not null,
  note        text,
  created_at  timestamptz not null default now(),
  backdated   boolean not null default false
);
create index if not exists prod_batch_events_batch_idx on public.prod_batch_events (batch_id);

-- 2.4 วัสดุปลูก
create table if not exists public.prod_materials (
  bu        text not null default 'BU102',
  code      text not null,
  name      text not null,
  unit      text not null,
  min_qty   numeric not null default 0 check (min_qty >= 0),
  active    boolean not null default true,
  note      text,
  created_at timestamptz not null default now(),
  primary key (bu, code)
);
create table if not exists public.prod_requisitions (
  req_no       text primary key,             -- RQ-YYMM-NNN
  bu           text not null default 'BU102',
  code         text not null,
  qty          numeric not null check (qty > 0),
  batch_id     text references public.prod_batches(batch_id),
  mix_lot      text,
  purpose      text,
  requested_on date not null,
  requester    text not null,
  status       text not null default 'รออนุมัติ' check (status in ('รออนุมัติ','อนุมัติแล้ว','ไม่อนุมัติ')),
  decided_by   text,
  decided_at   timestamptz,
  decide_note  text,
  created_at   timestamptz not null default now(),
  foreign key (bu, code) references public.prod_materials(bu, code)
);
create table if not exists public.prod_material_moves (
  id         bigserial primary key,
  bu         text not null default 'BU102',
  code       text not null,
  kind       text not null check (kind in ('opening','in','out')),
  qty        numeric not null check (qty > 0),
  on_date    date not null,
  req_no     text references public.prod_requisitions(req_no),
  recorder   text not null,
  note       text,
  created_at timestamptz not null default now(),
  foreign key (bu, code) references public.prod_materials(bu, code)
);
create index if not exists prod_material_moves_code_idx on public.prod_material_moves (bu, code);

-- RLS + GRANT: อ่านได้เฉพาะบัญชีที่เข้าระบบแล้ว, เขียนผ่าน RPC เท่านั้น
do $$ declare t text; begin
  foreach t in array array['prod_supplier_intakes','prod_batch_sources','prod_batch_events','prod_materials','prod_requisitions','prod_material_moves'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
do $$ begin
  revoke all on sequence public.prod_batch_sources_id_seq, public.prod_batch_events_id_seq, public.prod_material_moves_id_seq from public, anon, authenticated;
end $$;

-- ---------- 3) helper (internal — ไม่ grant ใคร) ----------
create or replace function public.prod_today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Bangkok')::date $$;

-- ชื่อผู้มีสิทธิ์อนุมัติ (prod_approve) ของบัญชีที่เข้าระบบอยู่ หรือ null
create or replace function public.prod_approver_name(p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(p.display_name), ''), u.email)
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = auth.uid()
     and exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'prod_approve' and rp.bu in (p_bu, '*'))
   limit 1;
$$;

-- เลขเอกสารถัดไป PREFIX-YYMM-NNN (เรียกหลัง lock prefix แล้ว)
create or replace function public.prod_next_no(p_prefix text, p_on date, p_table text, p_col text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_pre text := p_prefix || '-' || to_char(p_on, 'YYMM') || '-'; v_seq int;
begin
  perform pg_advisory_xact_lock(hashtext('prod_no:' || v_pre));
  execute format('select coalesce(max(substring(%1$I from ''-(\d+)$'')::int), 0) + 1 from public.%2$I where %1$I like $1 and %1$I ~ ''^[A-Z]{2}-\d{4}-\d+$''',
                 p_col, p_table) into v_seq using v_pre || '%';
  return v_pre || lpad(v_seq::text, 3, '0');
end $$;

-- คงเหลือของรายการรับ (ยังไม่ได้ตั้ง Batch)
create or replace function public.prod_receipt_left(p_id bigint)
returns integer language sql stable security definer set search_path = '' as $$
  select r.received - coalesce((select sum(s.qty + s.lost) from public.prod_batch_sources s where s.receipt_id = r.id), 0)
    from public.prod_receipts r where r.id = p_id and r.batch_id is null;
$$;
create or replace function public.prod_intake_left(p_no text)
returns integer language sql stable security definer set search_path = '' as $$
  select i.sent_qty - i.rejected - coalesce((select sum(s.qty + s.lost) from public.prod_batch_sources s where s.intake_no = i.intake_no), 0)
    from public.prod_supplier_intakes i where i.intake_no = p_no;
$$;
-- คงเหลือของ Batch = ตั้งต้น + Σ(ได้ − นำมาย้าย) − Σตาย − ที่แบ่งไป Batch อื่น
create or replace function public.prod_batch_left(p_batch text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(b.start_qty, 0)
       + coalesce((select sum(coalesce(e.qty_out, 0) - coalesce(e.qty_in, 0)) from public.prod_batch_events e where e.batch_id = b.batch_id and e.kind = 'move'), 0)
       - coalesce((select sum(e.lost) from public.prod_batch_events e where e.batch_id = b.batch_id and e.kind = 'loss'), 0)
       - coalesce((select sum(s.qty + s.lost) from public.prod_batch_sources s where s.parent_batch = b.batch_id), 0)
    from public.prod_batches b where b.batch_id = p_batch;
$$;
-- ขั้น/รอบปัจจุบันของ Batch
create or replace function public.prod_batch_pos(p_batch text, out step text, out cycle text, out since date)
language sql stable security definer set search_path = '' as $$
  select coalesce(e.to_step, b.start_step), coalesce(e.to_cycle, b.start_cycle), coalesce(e.on_date, b.received_on)
    from public.prod_batches b
    left join lateral (select x.to_step, x.to_cycle, x.on_date from public.prod_batch_events x
                        where x.batch_id = b.batch_id and x.kind = 'move' order by x.on_date desc, x.id desc limit 1) e on true
   where b.batch_id = p_batch;
$$;
create or replace function public.prod_check_date(p_on date, p_min date, p_label text)
returns boolean language plpgsql stable set search_path = '' as $$
begin
  if p_on is null then raise exception 'กรุณาระบุวันที่'; end if;
  if p_on > public.prod_today() then raise exception 'วันที่ต้องไม่เกินวันนี้'; end if;
  if p_min is not null and p_on < p_min then raise exception 'วันที่ต้องไม่ก่อน% (%)', p_label, to_char(p_min, 'DD/MM/YYYY'); end if;
  return p_on <> public.prod_today();
end $$;
create or replace function public.prod_log(p_email text, p_action text, p_target text, p_detail text)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (lower(btrim(p_email)), 'account', 'production', p_action, p_target, p_detail);
$$;
-- สร้าง Batch ใหม่ (ใช้ภายใน)
create or replace function public.prod_new_batch(p_bu text, p_on date, p_kind text, p_variety text, p_unit text, p_qty int,
                                                 p_step text, p_cycle text, p_parent text, p_medium text, p_size text,
                                                 p_name text, p_note text, p_back boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_id text;
begin
  v_id := public.prod_next_no('PB', p_on, 'prod_batches', 'batch_id');
  insert into public.prod_batches (batch_id, bu, received_on, receiver, note, created_at, backdated, kind, variety, unit, start_qty,
                                   start_step, start_cycle, parent_batch, medium, bottle_size)
  values (v_id, p_bu, p_on, p_name, nullif(btrim(p_note), ''), now(), p_back, p_kind, p_variety, p_unit, p_qty,
          p_step, p_cycle, p_parent, p_medium, p_size);
  return v_id;
end $$;
create or replace function public.prod_check_medium(p_medium text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if nullif(btrim(p_medium), '') is null then raise exception 'กรุณาเลือกสูตรอาหาร'; end if;
  if not exists (select 1 from public.rnd_media where name = btrim(p_medium) and coalesce(active, true)) then
    raise exception 'ไม่พบสูตรอาหาร % (หรือปิดใช้งานแล้ว)', btrim(p_medium);
  end if;
end $$;

-- ---------- 4) รับจาก R&D → สต็อกรับเข้า ----------
-- p_items = [{delivery_no, lot_id, received, rejected, close}] — received = ผ่านเกณฑ์, rejected = ไม่ผ่านเกณฑ์ (นับเป็นของเสียตอนรับ)
-- received + rejected ≤ ที่ยังไม่ได้รับของใบ; ครบ หรือ close = ปิดใบ (ส่วนที่เหลือ = เสียตอนรับ)
create or replace function public.prod_intake_rnd(p_email text, p_bu text, p_on date, p_items jsonb, p_reason text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_back boolean; it record; d public.rnd_deliveries%rowtype;
  v_had numeric; v_left numeric; v_total numeric; v_close boolean; v_no text; v_out jsonb := '[]';
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล Production'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'เลือกใบส่งมอบอย่างน้อย 1 ใบ'; end if;
  if (select count(*) from (select distinct x->>'delivery_no', x->>'lot_id' from jsonb_array_elements(p_items) x) y) <> jsonb_array_length(p_items) then
    raise exception 'เลือกใบส่งมอบซ้ำ';
  end if;
  perform pg_advisory_xact_lock(hashtext('rnd_delivery_review'));
  v_back := public.prod_check_date(p_on, null, '');
  for it in select x->>'delivery_no' as no, x->>'lot_id' as lot, coalesce(x->>'received', '0') as got, coalesce(x->>'rejected', '0') as rej,
                   coalesce((x->>'close')::boolean, false) as cl
              from jsonb_array_elements(p_items) x loop
    select * into d from public.rnd_deliveries where delivery_no = it.no and lot_id = it.lot for update;
    if not found then raise exception 'ไม่พบใบส่งมอบ % (%)', coalesce(it.no, ''), coalesce(it.lot, ''); end if;
    if d.status not in ('รอ Production ยืนยันรับ', 'Production รับบางส่วน') then raise exception 'ใบส่งมอบ % สถานะ "%" แล้ว', d.delivery_no, d.status; end if;
    if it.got !~ '^\d+$' or it.rej !~ '^\d+$' then raise exception 'ใบ %: จำนวนต้องเป็นจำนวนเต็ม', d.delivery_no; end if;
    if it.got::int + it.rej::int < 1 then raise exception 'ใบ %: ใส่จำนวนที่ผ่านเกณฑ์หรือไม่ผ่านเกณฑ์อย่างน้อย 1', d.delivery_no; end if;
    select coalesce(sum(received + rejected), 0) into v_had from public.prod_receipts where delivery_no = d.delivery_no and lot_id = d.lot_id;
    v_left := d.sent_bottles - v_had;
    if it.got::int + it.rej::int > v_left then raise exception 'ใบ %: รับได้อีกไม่เกิน % ขวด', d.delivery_no, v_left; end if;
    if it.rej::int > 0 and nullif(btrim(p_reason), '') is null then raise exception 'กรุณาเลือกสาเหตุที่ไม่ผ่านเกณฑ์'; end if;
    if p_on < d.sent_on then raise exception 'วันที่รับต้องไม่ก่อนวันที่ส่งของใบ % (%)', d.delivery_no, to_char(d.sent_on, 'DD/MM/YYYY'); end if;
    v_no := public.prod_next_no('RR', p_on, 'prod_receipts', 'intake_no');
    insert into public.prod_receipts (delivery_no, lot_id, batch_id, received_on, received, rejected, reject_reason, receiver, note, backdated, intake_no)
    values (d.delivery_no, d.lot_id, null, p_on, it.got::int, it.rej::int, case when it.rej::int > 0 then btrim(p_reason) end,
            v_name, nullif(btrim(p_note), ''), v_back, v_no);
    v_total := v_had + it.got::int + it.rej::int;
    v_close := it.cl or v_total >= d.sent_bottles;
    update public.rnd_deliveries
       set status = case when v_close then 'Production รับแล้ว' else 'Production รับบางส่วน' end,
           received_on = p_on, received_bottles = (select sum(received) from public.prod_receipts where delivery_no = d.delivery_no and lot_id = d.lot_id),
           receiver = v_name, reviewed_at = now()
     where delivery_no = d.delivery_no and lot_id = d.lot_id;
    v_out := v_out || jsonb_build_object('intake_no', v_no, 'delivery_no', d.delivery_no, 'received', it.got::int, 'rejected', it.rej::int, 'closed', v_close);
    perform public.prod_log(p_email, 'ตรวจรับจาก R&D', v_no,
      format('%s · %s · ผ่าน %s ขวด · ไม่ผ่าน %s%s · %s%s', d.delivery_no, d.lot_id, it.got, it.rej,
             case when it.rej::int > 0 then ' (' || btrim(p_reason) || ')' else '' end, to_char(p_on, 'DD/MM/YYYY'),
             case when v_close then ' · ปิดใบ' else '' end));
  end loop;
  return jsonb_build_object('items', v_out, 'backdated', v_back);
end $$;

-- ---------- 5) รับจาก Supplier → สต็อกรับเข้า ----------
create or replace function public.prod_intake_supplier(p_email text, p_bu text, p_on date, p_supplier text, p_variety text,
                                                       p_sent int, p_rejected int, p_reason text, p_unit_cost numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_back boolean; v_no text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล Production'; end if;
  v_back := public.prod_check_date(p_on, null, '');
  if nullif(btrim(p_supplier), '') is null then raise exception 'กรุณาระบุ Supplier'; end if;
  if nullif(btrim(p_variety), '') is null then raise exception 'กรุณาระบุสายพันธุ์'; end if;
  if p_sent is null or p_sent < 1 then raise exception 'จำนวนที่มาส่งต้องมากกว่า 0'; end if;
  if coalesce(p_rejected, 0) < 0 or coalesce(p_rejected, 0) > p_sent then raise exception 'จำนวนที่ไม่ผ่านเกณฑ์ต้องอยู่ระหว่าง 0 ถึง %', p_sent; end if;
  if coalesce(p_rejected, 0) > 0 and nullif(btrim(p_reason), '') is null then raise exception 'กรุณาเลือกสาเหตุที่ไม่ผ่านเกณฑ์'; end if;
  if p_unit_cost is not null and p_unit_cost < 0 then raise exception 'ต้นทุนต่อต้นต้องไม่ติดลบ'; end if;
  v_no := public.prod_next_no('RS', p_on, 'prod_supplier_intakes', 'intake_no');
  insert into public.prod_supplier_intakes (intake_no, bu, received_on, supplier, variety, sent_qty, rejected, reject_reason, unit_cost, receiver, note, backdated)
  values (v_no, p_bu, p_on, btrim(p_supplier), btrim(p_variety), p_sent, coalesce(p_rejected, 0),
          case when coalesce(p_rejected, 0) > 0 then btrim(p_reason) end, p_unit_cost, v_name, nullif(btrim(p_note), ''), v_back);
  perform public.prod_log(p_email, 'รับกล้าจาก Supplier', v_no,
    format('%s · %s · ส่ง %s ต้น · ไม่ผ่าน %s · %s', btrim(p_supplier), btrim(p_variety), p_sent, coalesce(p_rejected, 0), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('intake_no', v_no, 'backdated', v_back);
end $$;

-- ---------- 6) ตั้ง Batch ----------
-- จาก R&D: p_sources = [{receipt_id, qty}] (ผลรวม = แม่พันธุ์ + เร่งราก + เสีย) → Batch แม่พันธุ์ (ขั้นที่ 6, C0) และ/หรือ เร่งราก (ขั้นที่ 10B)
-- ทุกรายการต้องสายพันธุ์เดียวกัน (Lot ต้นทางคนละสายพันธุ์ = ตั้งแยกครั้ง)
create or replace function public.prod_batch_from_rnd(p_email text, p_bu text, p_on date, p_sources jsonb,
                                                      p_mother int, p_root int, p_lost int, p_medium text, p_size text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_back boolean; it record; r public.prod_receipts%rowtype; v_left int; v_sum int := 0; v_var text; v_v text;
  v_mother text; v_root text; v_need int; v_take int; v_alloc jsonb := '[]'; a record; v_min date;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_sources is null or jsonb_typeof(p_sources) <> 'array' or jsonb_array_length(p_sources) = 0 then raise exception 'เลือกรายการรับอย่างน้อย 1 รายการ'; end if;
  if coalesce(p_mother, 0) < 0 or coalesce(p_root, 0) < 0 or coalesce(p_lost, 0) < 0 then raise exception 'จำนวนต้องไม่ติดลบ'; end if;
  if coalesce(p_mother, 0) + coalesce(p_root, 0) < 1 then raise exception 'ใส่จำนวนแม่พันธุ์หรือเร่งรากอย่างน้อย 1'; end if;
  if coalesce(p_root, 0) > 0 then perform public.prod_check_medium(p_medium); end if;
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
  if v_sum <> coalesce(p_mother, 0) + coalesce(p_root, 0) + coalesce(p_lost, 0) then
    raise exception 'แม่พันธุ์ + เร่งราก + เสีย (%) ต้องเท่ากับจำนวนที่เลือก (%)', coalesce(p_mother, 0) + coalesce(p_root, 0) + coalesce(p_lost, 0), v_sum;
  end if;
  v_back := public.prod_check_date(p_on, v_min, 'วันที่รับ');
  if coalesce(p_mother, 0) > 0 then
    v_mother := public.prod_new_batch(p_bu, p_on, 'mother', v_var, 'ขวด', p_mother, '6', 'C0', null, null, null, v_name, p_note, v_back);
  end if;
  if coalesce(p_root, 0) > 0 then
    v_root := public.prod_new_batch(p_bu, p_on, 'root', v_var, 'ขวด', p_root, '10B', 'C0', null, btrim(p_medium), nullif(btrim(p_size), ''), v_name, p_note, v_back);
  end if;
  -- กระจายต้นทาง: เติมแม่พันธุ์ก่อน แล้วเร่งราก แล้วส่วนที่เสีย ตามลำดับรายการ
  for a in select x.batch, x.need from (values (1, v_mother, coalesce(p_mother, 0)), (2, v_root, coalesce(p_root, 0)), (3, null, coalesce(p_lost, 0))) x(o, batch, need) order by x.o loop
    v_need := a.need;
    for it in select (x->>'receipt_id')::bigint as id, (x->>'qty')::int as qty, ord from jsonb_array_elements(p_sources) with ordinality t(x, ord) order by ord loop
      exit when v_need <= 0;
      v_take := least(v_need, it.qty - coalesce((select sum((e->>'q')::int) from jsonb_array_elements(v_alloc) e where (e->>'id')::bigint = it.id), 0));
      continue when v_take <= 0;
      v_alloc := v_alloc || jsonb_build_object('id', it.id, 'q', v_take);
      if a.batch is not null then
        insert into public.prod_batch_sources (batch_id, receipt_id, qty) values (a.batch, it.id, v_take);
      else
        -- เสียตอนตั้ง Batch: หักจากรายการรับ แต่ไม่เข้า Batch (ผูกไว้กับ Batch แรกของครั้งนี้)
        insert into public.prod_batch_sources (batch_id, receipt_id, qty, lost) values (coalesce(v_mother, v_root), it.id, 0, v_take);
      end if;
      v_need := v_need - v_take;
    end loop;
  end loop;
  perform public.prod_log(p_email, 'ตั้ง Batch จากรับจาก R&D', concat_ws(', ', v_mother, v_root),
    format('แม่พันธุ์ %s · เร่งราก %s · เสีย %s ขวด · %s', coalesce(p_mother, 0), coalesce(p_root, 0), coalesce(p_lost, 0), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('mother', v_mother, 'root', v_root, 'backdated', v_back);
end $$;

-- จาก Supplier: p_sources = [{intake_no, qty}] → Batch เปลี่ยนถุง (ขั้นที่ 14 = ถุง 3 นิ้ว, 15 = ถุง 5 นิ้ว); ได้ = ผลรวม − ตายตอนย้ายถุง
create or replace function public.prod_batch_from_supplier(p_email text, p_bu text, p_on date, p_sources jsonb, p_step text, p_lost int, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_back boolean; it record; i public.prod_supplier_intakes%rowtype; v_left int; v_sum int := 0; v_var text;
        v_id text; v_min date; v_lost int := coalesce(p_lost, 0); v_take int;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_step not in ('14', '15') then raise exception 'เลือกขนาดถุง'; end if;
  if p_sources is null or jsonb_typeof(p_sources) <> 'array' or jsonb_array_length(p_sources) = 0 then raise exception 'เลือกรายการรับอย่างน้อย 1 รายการ'; end if;
  perform pg_advisory_xact_lock(hashtext('prod_stock'));
  for it in select x->>'intake_no' as no, (x->>'qty')::int as qty from jsonb_array_elements(p_sources) x loop
    select * into i from public.prod_supplier_intakes where intake_no = it.no and bu = p_bu;
    if not found then raise exception 'ไม่พบรายการรับ %', it.no; end if;
    v_left := public.prod_intake_left(it.no);
    if it.qty is null or it.qty < 1 or it.qty > v_left then raise exception '% : ใช้ได้ 1 ถึง % ต้น', it.no, v_left; end if;
    if v_var is null then v_var := i.variety; elsif lower(v_var) <> lower(i.variety) then raise exception 'รายการที่เลือกต้องเป็นสายพันธุ์เดียวกัน'; end if;
    v_min := greatest(coalesce(v_min, i.received_on), i.received_on);
    v_sum := v_sum + it.qty;
  end loop;
  if v_lost < 0 or v_lost >= v_sum then raise exception 'จำนวนที่ตายต้องน้อยกว่าจำนวนที่เปลี่ยนถุง (%)', v_sum; end if;
  v_back := public.prod_check_date(p_on, v_min, 'วันที่รับ');
  v_id := public.prod_new_batch(p_bu, p_on, 'bag', v_var, 'ต้น', v_sum - v_lost, p_step, null, null, null, null, v_name, p_note, v_back);
  for it in select x->>'intake_no' as no, (x->>'qty')::int as qty, ord from jsonb_array_elements(p_sources) with ordinality t(x, ord) order by ord loop
    v_take := least(v_lost, it.qty - 1);       -- แต่ละรายการเหลือเข้า Batch อย่างน้อย 1
    if v_take < 0 then v_take := 0; end if;
    insert into public.prod_batch_sources (batch_id, intake_no, qty, lost) values (v_id, it.no, it.qty - v_take, v_take);
    v_lost := v_lost - v_take;
  end loop;
  if v_lost > 0 then raise exception 'จำนวนที่ตายมากเกินไป'; end if;
  perform public.prod_log(p_email, 'ตั้ง Batch เปลี่ยนถุง', v_id,
    format('ขั้นที่ %s · %s ต้น · ตาย %s · %s', p_step, v_sum - coalesce(p_lost, 0), coalesce(p_lost, 0), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', v_id, 'backdated', v_back);
end $$;

-- ---------- 7) กิจกรรมของ Batch ----------
-- ลำดับขั้นตามประเภท
create or replace function public.prod_steps(p_kind text) returns text[] language sql immutable set search_path = '' as $$
  select case p_kind when 'mother' then array['6','7','8','9'] when 'root' then array['10B','11','12','13','14','15']
                     when 'bag' then array['14','15'] else array[]::text[] end $$;

create or replace function public.prod_batch_lock(p_bu text, p_batch text, p_email text, out o_name text, out o_b public.prod_batches)
language plpgsql security definer set search_path = '' as $$
begin
  o_name := public.prod_resolve_email(p_email, p_bu);
  if o_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  perform pg_advisory_xact_lock(hashtext('prod_stock'));
  select * into o_b from public.prod_batches where batch_id = btrim(p_batch) and bu = p_bu;
  if not found then raise exception 'ไม่พบ Batch %', p_batch; end if;
  if o_b.kind = 'legacy' then raise exception 'Batch % เป็นข้อมูลช่วงทดสอบเดิม — ใช้ทำกิจกรรมไม่ได้', o_b.batch_id; end if;
end $$;

-- ย้ายขั้น (ทั้ง Batch): p_to = ขั้นถัดไปตามประเภท หรือ '6' (แม่พันธุ์จากขั้นที่ 9 = Sub-culture รอบถัดไป ถึง C3)
create or replace function public.prod_move_batch(p_email text, p_bu text, p_batch text, p_on date, p_to text, p_got int, p_lost int,
                                                  p_medium text, p_size text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lk record; v_name text; b public.prod_batches; p record; v_left int; v_steps text[]; v_i int; v_j int; v_cycle text; v_back boolean; v_got int;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  select * into p from public.prod_batch_pos(b.batch_id);
  v_left := public.prod_batch_left(b.batch_id);
  if v_left < 1 then raise exception 'Batch นี้ไม่มีคงเหลือแล้ว'; end if;
  v_steps := public.prod_steps(b.kind); v_i := array_position(v_steps, p.step); v_j := array_position(v_steps, p_to);
  v_cycle := p.cycle;
  if b.kind = 'mother' and p.step = '9' and p_to = '6' then
    if coalesce(nullif(substring(p.cycle from '\d+'), '')::int, 0) >= 3 then raise exception 'ครบ C3 แล้ว — วน Sub-culture ต่อไม่ได้'; end if;
    v_cycle := 'C' || (coalesce(nullif(substring(p.cycle from '\d+'), '')::int, 0) + 1);
  elsif v_i is null or v_j is null or v_j <= v_i then
    raise exception 'ย้ายจากขั้นที่ % ไปขั้นที่ % ไม่ได้', p.step, coalesce(p_to, '?');
  end if;
  if coalesce(p_lost, 0) < 0 or coalesce(p_lost, 0) > v_left then raise exception 'จำนวนที่ตายต้องอยู่ระหว่าง 0 ถึง %', v_left; end if;
  v_got := coalesce(p_got, v_left - coalesce(p_lost, 0));
  if v_got < 1 then raise exception 'จำนวนที่ได้ในขั้นใหม่ต้องมากกว่า 0 (ถ้าตายหมดให้ใช้ "บันทึกต้นตาย")'; end if;
  if b.kind <> 'mother' and v_got > v_left - coalesce(p_lost, 0) then raise exception 'จำนวนที่ได้ต้องไม่เกิน %', v_left - coalesce(p_lost, 0); end if;
  if b.kind = 'mother' then perform public.prod_check_medium(p_medium); end if;
  v_back := public.prod_check_date(p_on, p.since, 'วันที่เข้าขั้นปัจจุบัน');
  insert into public.prod_batch_events (batch_id, kind, on_date, from_step, to_step, from_cycle, to_cycle, qty_in, qty_out, lost, medium, bottle_size, recorder, note, backdated)
  values (b.batch_id, 'move', p_on, p.step, p_to, p.cycle, v_cycle, v_left, v_got, coalesce(p_lost, 0),
          nullif(btrim(p_medium), ''), nullif(btrim(p_size), ''), v_name, nullif(btrim(p_note), ''), v_back);
  perform public.prod_log(p_email, 'ย้ายขั้น Batch', b.batch_id,
    format('ขั้นที่ %s → %s%s · %s → %s · ตาย %s · %s', p.step, p_to, case when v_cycle is distinct from p.cycle then ' (' || v_cycle || ')' else '' end,
           v_left, v_got, coalesce(p_lost, 0), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', b.batch_id, 'step', p_to, 'cycle', v_cycle, 'left', v_got);
end $$;

-- แม่พันธุ์ → แบ่งไปเร่งราก (ตั้ง Batch เร่งรากใหม่ ขั้นที่ 10B) ได้ตั้งแต่ขั้นที่ 6
create or replace function public.prod_split_root(p_email text, p_bu text, p_batch text, p_on date, p_qty int, p_got int,
                                                  p_medium text, p_size text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lk record; v_name text; b public.prod_batches; p record; v_left int; v_back boolean; v_id text; v_got int;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  if b.kind <> 'mother' then raise exception 'แบ่งไปเร่งรากได้เฉพาะ Batch แม่พันธุ์'; end if;
  select * into p from public.prod_batch_pos(b.batch_id);
  if p.step not in ('6','7','8','9') then raise exception 'แบ่งไปเร่งรากได้ตั้งแต่ขั้นที่ 6'; end if;
  v_left := public.prod_batch_left(b.batch_id);
  if p_qty is null or p_qty < 1 or p_qty > v_left then raise exception 'จำนวนขวดที่แบ่งต้องอยู่ระหว่าง 1 ถึง %', v_left; end if;
  v_got := coalesce(p_got, p_qty);
  if v_got < 1 then raise exception 'จำนวนขวดในเร่งรากต้องมากกว่า 0'; end if;
  perform public.prod_check_medium(p_medium);
  v_back := public.prod_check_date(p_on, p.since, 'วันที่เข้าขั้นปัจจุบัน');
  v_id := public.prod_new_batch(p_bu, p_on, 'root', b.variety, 'ขวด', v_got, '10B', p.cycle, b.batch_id, btrim(p_medium), nullif(btrim(p_size), ''), v_name, p_note, v_back);
  insert into public.prod_batch_sources (batch_id, parent_batch, qty) values (v_id, b.batch_id, p_qty);
  perform public.prod_log(p_email, 'แบ่งแม่พันธุ์ไปเร่งราก', v_id,
    format('จาก %s (ขั้นที่ %s %s) · %s ขวด → %s ขวด · %s', b.batch_id, p.step, coalesce(p.cycle, ''), p_qty, v_got, to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', v_id, 'backdated', v_back);
end $$;

create or replace function public.prod_record_loss(p_email text, p_bu text, p_batch text, p_on date, p_qty int, p_cause text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lk record; v_name text; b public.prod_batches; p record; v_left int; v_back boolean;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  select * into p from public.prod_batch_pos(b.batch_id);
  v_left := public.prod_batch_left(b.batch_id);
  if p_qty is null or p_qty < 1 or p_qty > v_left then raise exception 'จำนวนต้องอยู่ระหว่าง 1 ถึง %', v_left; end if;
  if nullif(btrim(p_cause), '') is null then raise exception 'กรุณาเลือกสาเหตุ'; end if;
  v_back := public.prod_check_date(p_on, p.since, 'วันที่เข้าขั้นปัจจุบัน');
  insert into public.prod_batch_events (batch_id, kind, on_date, from_step, from_cycle, lost, cause, recorder, note, backdated)
  values (b.batch_id, 'loss', p_on, p.step, p.cycle, p_qty, btrim(p_cause), v_name, nullif(btrim(p_note), ''), v_back);
  perform public.prod_log(p_email, 'บันทึกต้นตาย', b.batch_id, format('%s %s · %s · %s', p_qty, coalesce(b.unit, ''), btrim(p_cause), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', b.batch_id, 'left', v_left - p_qty);
end $$;

-- ดูแล: บันทึกได้หลาย Batch พร้อมกัน
create or replace function public.prod_record_care(p_email text, p_bu text, p_batches text[], p_on date, p_topic text, p_hours numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_back boolean; v_id text; b public.prod_batches; p record; n int := 0;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_batches is null or cardinality(p_batches) = 0 then raise exception 'เลือก Batch อย่างน้อย 1 Batch'; end if;
  if nullif(btrim(p_topic), '') is null then raise exception 'กรุณาระบุหัวข้อการดูแล'; end if;
  if p_hours is not null and (p_hours < 0 or p_hours > 24) then raise exception 'ชั่วโมงต่อวันต้องอยู่ระหว่าง 0 ถึง 24'; end if;
  v_back := public.prod_check_date(p_on, null, '');
  foreach v_id in array p_batches loop
    select * into b from public.prod_batches where batch_id = v_id and bu = p_bu;
    if not found or b.kind = 'legacy' then raise exception 'ไม่พบ Batch %', v_id; end if;
    select * into p from public.prod_batch_pos(b.batch_id);
    if p_on < b.received_on then raise exception 'วันที่ต้องไม่ก่อนวันที่ตั้ง Batch % (%)', v_id, to_char(b.received_on, 'DD/MM/YYYY'); end if;
    insert into public.prod_batch_events (batch_id, kind, on_date, from_step, from_cycle, topic, hours, recorder, note, backdated)
    values (b.batch_id, 'care', p_on, p.step, p.cycle, btrim(p_topic), p_hours, v_name, nullif(btrim(p_note), ''), v_back);
    n := n + 1;
  end loop;
  perform public.prod_log(p_email, 'บันทึกการดูแล', array_to_string(p_batches, ', '),
    format('%s%s · %s', btrim(p_topic), case when p_hours is not null then ' · ' || p_hours || ' ชม./วัน' else '' end, to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('count', n);
end $$;

-- ตรวจการเติบโต: p_items = [{name, value, pass}] อย่างน้อย 1 เกณฑ์
create or replace function public.prod_record_audit(p_email text, p_bu text, p_batch text, p_on date, p_items jsonb, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lk record; v_name text; b public.prod_batches; p record; v_back boolean; v_items jsonb; v_pass boolean;
begin
  select * into lk from public.prod_batch_lock(p_bu, p_batch, p_email); v_name := lk.o_name; b := lk.o_b;
  select * into p from public.prod_batch_pos(b.batch_id);
  select coalesce(jsonb_agg(jsonb_build_object('name', btrim(x->>'name'), 'value', nullif(btrim(coalesce(x->>'value', '')), ''),
                                               'pass', coalesce((x->>'pass')::boolean, false))), '[]')
    into v_items from jsonb_array_elements(coalesce(p_items, '[]')) x where nullif(btrim(x->>'name'), '') is not null;
  if jsonb_array_length(v_items) = 0 then raise exception 'ใส่เกณฑ์ตรวจอย่างน้อย 1 รายการ'; end if;
  select bool_and((x->>'pass')::boolean) into v_pass from jsonb_array_elements(v_items) x;
  v_back := public.prod_check_date(p_on, b.received_on, 'วันที่ตั้ง Batch');
  insert into public.prod_batch_events (batch_id, kind, on_date, from_step, from_cycle, detail, passed, recorder, note, backdated)
  values (b.batch_id, 'audit', p_on, p.step, p.cycle, v_items, v_pass, v_name, nullif(btrim(p_note), ''), v_back);
  perform public.prod_log(p_email, 'ตรวจการเติบโต', b.batch_id,
    format('%s · %s เกณฑ์ · %s', case when v_pass then 'ผ่านทุกเกณฑ์' else 'ไม่ผ่านบางเกณฑ์' end, jsonb_array_length(v_items), to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('batch_id', b.batch_id, 'passed', v_pass);
end $$;

-- ---------- 8) วัสดุปลูก ----------
create or replace function public.prod_material_left(p_bu text, p_code text)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case when kind = 'out' then -qty else qty end), 0) from public.prod_material_moves where bu = p_bu and code = p_code;
$$;

-- เพิ่ม/แก้ Item (p_old_code null = เพิ่ม; p_opening = ยอดยกมาตอนเพิ่มเท่านั้น)
create or replace function public.prod_save_material(p_email text, p_bu text, p_old_code text, p_code text, p_name text, p_unit text,
                                                     p_min numeric, p_opening numeric, p_active boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_code text := upper(btrim(coalesce(p_code, '')));
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if v_code !~ '^[A-Z0-9][A-Z0-9_-]{0,19}$' then raise exception 'รหัสวัสดุใช้ตัวอักษรอังกฤษ ตัวเลข - _ ไม่เกิน 20 ตัว'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'กรุณาระบุชื่อวัสดุ'; end if;
  if nullif(btrim(p_unit), '') is null then raise exception 'กรุณาระบุหน่วย'; end if;
  if coalesce(p_min, 0) < 0 then raise exception 'สต็อกขั้นต่ำต้องไม่ติดลบ'; end if;
  perform pg_advisory_xact_lock(hashtext('prod_material'));
  if p_old_code is null then
    if exists (select 1 from public.prod_materials where bu = p_bu and code = v_code) then raise exception 'มีรหัส % แล้ว', v_code; end if;
    if coalesce(p_opening, 0) < 0 then raise exception 'ยอดยกมาต้องไม่ติดลบ'; end if;
    insert into public.prod_materials (bu, code, name, unit, min_qty, active, note) values (p_bu, v_code, btrim(p_name), btrim(p_unit), coalesce(p_min, 0), true, nullif(btrim(p_note), ''));
    if coalesce(p_opening, 0) > 0 then
      insert into public.prod_material_moves (bu, code, kind, qty, on_date, recorder, note) values (p_bu, v_code, 'opening', p_opening, public.prod_today(), v_name, 'ยอดยกมา');
    end if;
    perform public.prod_log(p_email, 'เพิ่มวัสดุปลูก', v_code, format('%s · %s · ขั้นต่ำ %s · ยอดยกมา %s', btrim(p_name), btrim(p_unit), coalesce(p_min, 0), coalesce(p_opening, 0)));
  else
    if v_code <> upper(btrim(p_old_code)) then raise exception 'เปลี่ยนรหัสวัสดุไม่ได้'; end if;
    update public.prod_materials set name = btrim(p_name), unit = btrim(p_unit), min_qty = coalesce(p_min, 0), active = coalesce(p_active, true), note = nullif(btrim(p_note), '')
     where bu = p_bu and code = v_code;
    if not found then raise exception 'ไม่พบวัสดุ %', v_code; end if;
    perform public.prod_log(p_email, 'แก้ไขวัสดุปลูก', v_code, format('%s · %s · ขั้นต่ำ %s%s', btrim(p_name), btrim(p_unit), coalesce(p_min, 0), case when coalesce(p_active, true) then '' else ' · ปิดใช้งาน' end));
  end if;
  return jsonb_build_object('code', v_code);
end $$;

create or replace function public.prod_material_in(p_email text, p_bu text, p_code text, p_on date, p_qty numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'จำนวนต้องมากกว่า 0'; end if;
  perform public.prod_check_date(p_on, null, '');
  if not exists (select 1 from public.prod_materials where bu = p_bu and code = p_code and active) then raise exception 'ไม่พบวัสดุ % (หรือปิดใช้งานแล้ว)', p_code; end if;
  insert into public.prod_material_moves (bu, code, kind, qty, on_date, recorder, note) values (p_bu, p_code, 'in', p_qty, p_on, v_name, nullif(btrim(p_note), ''));
  perform public.prod_log(p_email, 'รับวัสดุเข้าสต็อก', p_code, format('%s · %s', p_qty, to_char(p_on, 'DD/MM/YYYY')));
  return jsonb_build_object('code', p_code, 'left', public.prod_material_left(p_bu, p_code));
end $$;

create or replace function public.prod_request_material(p_email text, p_bu text, p_code text, p_qty numeric, p_batch text, p_mix_lot text, p_purpose text, p_on date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_no text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'จำนวนเบิกต้องมากกว่า 0'; end if;
  perform public.prod_check_date(p_on, null, '');
  if not exists (select 1 from public.prod_materials where bu = p_bu and code = p_code and active) then raise exception 'ไม่พบวัสดุ % (หรือปิดใช้งานแล้ว)', p_code; end if;
  if nullif(btrim(p_batch), '') is not null and not exists (select 1 from public.prod_batches where batch_id = btrim(p_batch) and bu = p_bu) then
    raise exception 'ไม่พบ Batch %', btrim(p_batch);
  end if;
  v_no := public.prod_next_no('RQ', p_on, 'prod_requisitions', 'req_no');
  insert into public.prod_requisitions (req_no, bu, code, qty, batch_id, mix_lot, purpose, requested_on, requester)
  values (v_no, p_bu, p_code, p_qty, nullif(btrim(p_batch), ''), nullif(btrim(p_mix_lot), ''), nullif(btrim(p_purpose), ''), p_on, v_name);
  perform public.prod_log(p_email, 'สร้างใบเบิกวัสดุ', v_no, format('%s · %s%s', p_code, p_qty, case when nullif(btrim(p_batch), '') is not null then ' · ' || btrim(p_batch) else '' end));
  return jsonb_build_object('req_no', v_no);
end $$;

-- หัวหน้าการผลิต (prod_approve) อนุมัติ = ตัดสต็อกทันที / ไม่อนุมัติ (ต้องมีเหตุผล)
create or replace function public.prod_decide_request(p_bu text, p_req text, p_approve boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; r public.prod_requisitions; v_left numeric; v_email text;
begin
  v_name := public.prod_approver_name(p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์อนุมัติ (ต้องเป็นหัวหน้าการผลิต)'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  perform pg_advisory_xact_lock(hashtext('prod_material'));
  select * into r from public.prod_requisitions where req_no = p_req and bu = p_bu for update;
  if not found then raise exception 'ไม่พบใบเบิก %', p_req; end if;
  if r.status <> 'รออนุมัติ' then raise exception 'ใบเบิก % สถานะ "%" แล้ว', r.req_no, r.status; end if;
  if p_approve then
    v_left := public.prod_material_left(p_bu, r.code);
    if r.qty > v_left then raise exception 'สต็อก % เหลือ % ไม่พอเบิก %', r.code, v_left, r.qty; end if;
    insert into public.prod_material_moves (bu, code, kind, qty, on_date, req_no, recorder, note)
    values (p_bu, r.code, 'out', r.qty, public.prod_today(), r.req_no, v_name, r.purpose);
  elsif nullif(btrim(p_note), '') is null then
    raise exception 'กรุณาระบุเหตุผลที่ไม่อนุมัติ';
  end if;
  update public.prod_requisitions set status = case when p_approve then 'อนุมัติแล้ว' else 'ไม่อนุมัติ' end,
         decided_by = v_name, decided_at = now(), decide_note = nullif(btrim(p_note), '') where req_no = r.req_no;
  perform public.prod_log(v_email, case when p_approve then 'อนุมัติใบเบิกวัสดุ' else 'ไม่อนุมัติใบเบิกวัสดุ' end, r.req_no,
    format('%s · %s%s', r.code, r.qty, case when nullif(btrim(p_note), '') is not null then ' · ' || btrim(p_note) else '' end));
  return jsonb_build_object('req_no', r.req_no, 'approved', p_approve);
end $$;

-- ---------- 9) prod_whoami คืน can_approve ----------
create or replace function public.prod_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email) into v_email, v_name
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = v_uid
     and exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'));
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์กรอกข้อมูล Production — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', public.my_roles_text(), 'staff', false, 'bu', p_bu,
                            'can_approve', public.prod_approver_name(p_bu) is not null);
end $$;

-- ---------- 10) GRANT ----------
-- รับเข้า Batch ทันทีแบบเดิมเลิกใช้ (การรับ = สต็อกรับเข้า แล้วตั้ง Batch ทีหลัง)
revoke all on function public.prod_receive(text, text, date, jsonb, text, text) from public, anon, authenticated;

do $$ declare f text; begin
  foreach f in array array[
    'prod_today()', 'prod_approver_name(text)', 'prod_next_no(text,date,text,text)', 'prod_receipt_left(bigint)', 'prod_intake_left(text)',
    'prod_batch_left(text)', 'prod_batch_pos(text)', 'prod_check_date(date,date,text)', 'prod_log(text,text,text,text)',
    'prod_new_batch(text,date,text,text,text,integer,text,text,text,text,text,text,text,boolean)', 'prod_check_medium(text)',
    'prod_steps(text)', 'prod_batch_lock(text,text,text)', 'prod_material_left(text,text)',
    'prod_intake_rnd(text,text,date,jsonb,text,text)', 'prod_intake_supplier(text,text,date,text,text,integer,integer,text,numeric,text)',
    'prod_batch_from_rnd(text,text,date,jsonb,integer,integer,integer,text,text,text)',
    'prod_batch_from_supplier(text,text,date,jsonb,text,integer,text)',
    'prod_move_batch(text,text,text,date,text,integer,integer,text,text,text)',
    'prod_split_root(text,text,text,date,integer,integer,text,text,text)',
    'prod_record_loss(text,text,text,date,integer,text,text)', 'prod_record_care(text,text,text[],date,text,numeric,text)',
    'prod_record_audit(text,text,text,date,jsonb,text)',
    'prod_save_material(text,text,text,text,text,text,numeric,numeric,boolean,text)', 'prod_material_in(text,text,text,date,numeric,text)',
    'prod_request_material(text,text,text,numeric,text,text,text,date)', 'prod_decide_request(text,text,boolean,text)',
    'prod_whoami(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  -- RPC ที่หน้าเว็บเรียก (ตรวจสิทธิ์ข้างในด้วย auth.uid()) — ที่เหลือเป็น helper ภายใน ไม่ grant ใคร
  foreach f in array array[
    'prod_intake_rnd(text,text,date,jsonb,text,text)', 'prod_intake_supplier(text,text,date,text,text,integer,integer,text,numeric,text)',
    'prod_batch_from_rnd(text,text,date,jsonb,integer,integer,integer,text,text,text)',
    'prod_batch_from_supplier(text,text,date,jsonb,text,integer,text)',
    'prod_move_batch(text,text,text,date,text,integer,integer,text,text,text)',
    'prod_split_root(text,text,text,date,integer,integer,text,text,text)',
    'prod_record_loss(text,text,text,date,integer,text,text)', 'prod_record_care(text,text,text[],date,text,numeric,text)',
    'prod_record_audit(text,text,text,date,jsonb,text)',
    'prod_save_material(text,text,text,text,text,text,numeric,numeric,boolean,text)', 'prod_material_in(text,text,text,date,numeric,text)',
    'prod_request_material(text,text,text,numeric,text,text,text,date)', 'prod_decide_request(text,text,boolean,text)',
    'prod_whoami(text)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
