-- 0056_prod_purchase_orders.sql — Production: ใบสั่งซื้อ (PO) ของ Supplier ในระบบ (ผู้ใช้สั่ง 2026-12-15)
-- กติกาที่ผู้ใช้กำหนด:
--   * PO ไม่มีกำหนดส่งแน่นอน — Supplier ส่งตามความสามารถรายรอบ/รายวัน ผู้รับรับทีละรอบจนครบจำนวนที่สั่ง (ไม่มีวันนัดส่ง)
--   * สิทธิ์ใหม่ prod_po "ออกใบสั่งซื้อ (PO) Production" (ราย BU) — ผู้ออก/แก้/ปิด PO
--   * รับของที่ไม่มี PO ต้องรับได้ แต่ถ้ามี PO เปิดอยู่ของ Supplier + สายพันธุ์นั้น (ยังรับไม่ครบ) ตอนรับ "ต้องอ้างอิง PO" นั้น
-- สถานะ PO: open = รับอยู่ / done = รับครบทุกสายพันธุ์ (คำนวณเอง กลับเป็น open ถ้าเพิ่มจำนวน) / closed = ปิดก่อนครบด้วยมือ (ต้องมีเหตุผล)
-- นับที่รับแล้วจาก "ผ่านเกณฑ์" (มาส่ง − ไม่ผ่าน); ไม่ผ่านเกณฑ์ไม่นับ — ต้องส่งชดเชยจนครบ
-- GRANT: ตารางใหม่อ่านได้เฉพาะ authenticated เขียนผ่าน RPC เท่านั้น; ฟังก์ชันทุกตัว revoke จาก public/anon/authenticated ก่อน แล้ว grant เฉพาะที่ตั้งใจ
-- รันซ้ำได้

-- ---------- 1) สิทธิ์ prod_po ----------
alter table public.app_role_perms drop constraint if exists app_role_perms_perm_check;
alter table public.app_role_perms add constraint app_role_perms_perm_check
  check (perm in ('org_edit','process_edit','cells_edit','staff_edit','plan_edit','load_edit','master_edit','lab_entry','lab_recipe','lab_variety',
                  'prod_entry','prod_approve','prod_soil_recipe','prod_po','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้กระบวนการทำงาน'
    when 'cells_edit' then 'แก้หน่วยการผลิต' when 'staff_edit' then 'จัดการบุคลากร'
    when 'plan_edit' then 'แก้แผนการผลิต (Batch)' when 'load_edit' then 'จัดการภาระงาน'
    when 'master_edit' then 'แก้ค่ามาตรฐานการผลิต'
    when 'lab_entry' then 'กรอกข้อมูล LAB' when 'lab_recipe' then 'ตั้งสูตรอาหาร LAB'
    when 'lab_variety' then 'จัดการสายพันธุ์'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'prod_approve' then 'อนุมัติ Production (หัวหน้าการผลิต)'
    when 'prod_soil_recipe' then 'ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)'
    when 'prod_po' then 'ออกใบสั่งซื้อ (PO) Production'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ---------- 2) ตาราง ----------
create table if not exists public.prod_purchase_orders (
  id bigint generated always as identity primary key,
  bu text not null,
  po_no text not null,
  supplier text not null,
  issued_on date not null default current_date,
  status text not null default 'open' check (status in ('open', 'done', 'closed')),
  note text,
  completed_on date,
  closed_on date,
  closed_reason text,
  issued_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bu, po_no)
);
create table if not exists public.prod_po_lines (
  id bigint generated always as identity primary key,
  po_id bigint not null references public.prod_purchase_orders(id) on delete cascade,
  variety text not null,
  qty integer not null check (qty > 0),
  unit_cost numeric check (unit_cost is null or unit_cost >= 0),
  unique (po_id, variety)
);
alter table public.prod_supplier_intakes add column if not exists po_id bigint references public.prod_purchase_orders(id);
create index if not exists prod_supplier_intakes_po_idx on public.prod_supplier_intakes (po_id);

do $$
declare t text;
begin
  foreach t in array array['prod_purchase_orders','prod_po_lines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------- 3) helper (ไม่ grant ใคร) ----------
create or replace function public.prod_po_received(p_po bigint, p_variety text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(i.sent_qty - i.rejected), 0)::int from public.prod_supplier_intakes i
   where i.po_id = p_po and btrim(i.variety) = btrim(p_variety);
$$;
revoke all on function public.prod_po_received(bigint, text) from public, anon, authenticated;

create or replace function public.prod_po_recalc(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare po public.prod_purchase_orders; v_done boolean;
begin
  select * into po from public.prod_purchase_orders where id = p_id for update;
  if not found or po.status = 'closed' then return; end if;
  select coalesce(bool_and(public.prod_po_received(po.id, l.variety) >= l.qty), false) into v_done from public.prod_po_lines l where l.po_id = po.id;
  if v_done and po.status <> 'done' then
    update public.prod_purchase_orders set status = 'done', completed_on = current_date, updated_at = now() where id = po.id;
  elsif not v_done and po.status = 'done' then
    update public.prod_purchase_orders set status = 'open', completed_on = null, updated_at = now() where id = po.id;
  end if;
end $$;
revoke all on function public.prod_po_recalc(bigint) from public, anon, authenticated;

create or replace function public.prod_po_assert(p_email text, p_bu text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception using message = 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if not public.has_perm('prod_po', p_bu) then raise exception using message = 'ไม่มีสิทธิ์ออกใบสั่งซื้อ (PO) — ต้องมีสิทธิ์ "ออกใบสั่งซื้อ (PO) Production"'; end if;
  return v_name;
end $$;
revoke all on function public.prod_po_assert(text, text) from public, anon, authenticated;

-- ---------- 4) ออก/แก้ PO ----------
-- p_data = {po_no, supplier, issued_on, note, lines:[{variety, qty, unit_cost}]}
create or replace function public.prod_po_save(p_email text, p_bu text, p_id bigint, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; po public.prod_purchase_orders; v_no text; v_sup text; v_on date; v_note text; l jsonb; v_var text; v_qty int; v_cost numeric;
  v_seen text[] := '{}'; v_has_rec boolean; r record; v_id bigint;
begin
  v_name := public.prod_po_assert(p_email, p_bu);
  v_no := btrim(coalesce(p_data->>'po_no', '')); v_sup := btrim(coalesce(p_data->>'supplier', ''));
  v_note := nullif(btrim(coalesce(p_data->>'note', '')), '');
  v_on := coalesce(nullif(p_data->>'issued_on', '')::date, current_date);
  if v_no = '' or length(v_no) > 40 then raise exception using message = 'กรุณาระบุเลขที่ PO (ไม่เกิน 40 ตัวอักษร)'; end if;
  if v_sup = '' or length(v_sup) > 120 then raise exception using message = 'กรุณาระบุ Supplier'; end if;
  if jsonb_typeof(p_data->'lines') is distinct from 'array' or jsonb_array_length(p_data->'lines') < 1 or jsonb_array_length(p_data->'lines') > 30 then
    raise exception using message = 'ต้องมีรายการสายพันธุ์อย่างน้อย 1 รายการ (ไม่เกิน 30)'; end if;
  for l in select * from jsonb_array_elements(p_data->'lines') loop
    v_var := btrim(coalesce(l->>'variety', ''));
    if v_var = '' then raise exception using message = 'กรุณาระบุสายพันธุ์ให้ครบทุกรายการ'; end if;
    if v_var = any(v_seen) then raise exception using message = format('สายพันธุ์ %s ซ้ำใน PO เดียวกัน — รวมเป็นรายการเดียว', v_var); end if;
    v_seen := v_seen || v_var;
    if coalesce(l->>'qty', '') !~ '^\d{1,9}$' or (l->>'qty')::int < 1 then raise exception using message = format('จำนวนที่สั่งของ %s ต้องเป็นจำนวนเต็มมากกว่า 0', v_var); end if;
    if coalesce(l->>'unit_cost', '') <> '' and ((l->>'unit_cost')::numeric < 0) then raise exception using message = 'ราคาต่อต้นไม่ถูกต้อง'; end if;
  end loop;

  if p_id is null then
    if exists (select 1 from public.prod_purchase_orders where bu = p_bu and po_no = v_no) then
      raise exception using message = format('เลขที่ PO %s มีอยู่แล้ว', v_no); end if;
    insert into public.prod_purchase_orders (bu, po_no, supplier, issued_on, note, issued_by) values (p_bu, v_no, v_sup, v_on, v_note, v_name) returning * into po;
    for l in select * from jsonb_array_elements(p_data->'lines') loop
      insert into public.prod_po_lines (po_id, variety, qty, unit_cost)
        values (po.id, btrim(l->>'variety'), (l->>'qty')::int, nullif(l->>'unit_cost', '')::numeric);
    end loop;
    perform public.prod_log(p_email, 'ออกใบสั่งซื้อ (PO)', po.po_no, format('%s · %s รายการ', po.supplier, jsonb_array_length(p_data->'lines')));
    return jsonb_build_object('id', po.id, 'po_no', po.po_no);
  end if;

  select * into po from public.prod_purchase_orders where id = p_id and bu = p_bu for update;
  if not found then raise exception using message = 'ไม่พบ PO'; end if;
  if po.status = 'closed' then raise exception using message = 'PO นี้ถูกปิดแล้ว — เปิด PO อีกครั้งก่อนแก้ไข'; end if;
  select exists (select 1 from public.prod_supplier_intakes where po_id = po.id) into v_has_rec;
  if v_has_rec and (lower(v_sup) <> lower(po.supplier) or v_no <> po.po_no) then
    raise exception using message = 'PO นี้มีการรับของแล้ว — แก้เลขที่ PO หรือ Supplier ไม่ได้'; end if;
  if v_no <> po.po_no and exists (select 1 from public.prod_purchase_orders where bu = p_bu and po_no = v_no) then
    raise exception using message = format('เลขที่ PO %s มีอยู่แล้ว', v_no); end if;
  -- สายพันธุ์ที่รับแล้วต้องยังอยู่ใน PO และจำนวนสั่งต้องไม่ต่ำกว่าที่รับแล้ว
  for r in select pl.variety, public.prod_po_received(po.id, pl.variety) rec from public.prod_po_lines pl where pl.po_id = po.id loop
    if r.rec > 0 and not (r.variety = any(v_seen)) then raise exception using message = format('ลบสายพันธุ์ %s ไม่ได้ — มีการรับแล้ว %s ต้น', r.variety, r.rec); end if;
  end loop;
  for l in select * from jsonb_array_elements(p_data->'lines') loop
    v_var := btrim(l->>'variety'); v_qty := (l->>'qty')::int;
    if v_qty < public.prod_po_received(po.id, v_var) then
      raise exception using message = format('จำนวนสั่งของ %s ต้องไม่ต่ำกว่าที่รับแล้ว (%s ต้น)', v_var, public.prod_po_received(po.id, v_var)); end if;
  end loop;
  update public.prod_purchase_orders set po_no = v_no, supplier = v_sup, issued_on = v_on, note = v_note, updated_at = now() where id = po.id;
  delete from public.prod_po_lines where po_id = po.id and not (variety = any(v_seen));
  for l in select * from jsonb_array_elements(p_data->'lines') loop
    insert into public.prod_po_lines (po_id, variety, qty, unit_cost) values (po.id, btrim(l->>'variety'), (l->>'qty')::int, nullif(l->>'unit_cost', '')::numeric)
      on conflict (po_id, variety) do update set qty = excluded.qty, unit_cost = excluded.unit_cost;
  end loop;
  perform public.prod_po_recalc(po.id);
  perform public.prod_log(p_email, 'แก้ใบสั่งซื้อ (PO)', v_no, format('%s · %s รายการ', v_sup, jsonb_array_length(p_data->'lines')));
  return jsonb_build_object('id', po.id, 'po_no', v_no);
end $$;
revoke all on function public.prod_po_save(text, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.prod_po_save(text, text, bigint, jsonb) to authenticated;

-- ปิด PO ก่อนครบ (ต้องมีเหตุผล) / เปิดกลับ / ลบ (เฉพาะที่ยังไม่มีการรับ)
create or replace function public.prod_po_close(p_email text, p_bu text, p_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare po public.prod_purchase_orders;
begin
  perform public.prod_po_assert(p_email, p_bu);
  select * into po from public.prod_purchase_orders where id = p_id and bu = p_bu for update;
  if not found then raise exception using message = 'ไม่พบ PO'; end if;
  if po.status <> 'open' then raise exception using message = 'ปิดได้เฉพาะ PO ที่ยังรับอยู่'; end if;
  if btrim(coalesce(p_reason, '')) = '' then raise exception using message = 'กรุณาระบุเหตุผลที่ปิด PO'; end if;
  update public.prod_purchase_orders set status = 'closed', closed_on = current_date, closed_reason = btrim(p_reason), updated_at = now() where id = po.id;
  perform public.prod_log(p_email, 'ปิดใบสั่งซื้อ (PO) ก่อนครบ', po.po_no, btrim(p_reason));
end $$;
revoke all on function public.prod_po_close(text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.prod_po_close(text, text, bigint, text) to authenticated;

create or replace function public.prod_po_reopen(p_email text, p_bu text, p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare po public.prod_purchase_orders;
begin
  perform public.prod_po_assert(p_email, p_bu);
  select * into po from public.prod_purchase_orders where id = p_id and bu = p_bu for update;
  if not found then raise exception using message = 'ไม่พบ PO'; end if;
  if po.status <> 'closed' then raise exception using message = 'เปิดกลับได้เฉพาะ PO ที่ถูกปิด'; end if;
  update public.prod_purchase_orders set status = 'open', closed_on = null, closed_reason = null, updated_at = now() where id = po.id;
  perform public.prod_po_recalc(po.id);
  perform public.prod_log(p_email, 'เปิดใบสั่งซื้อ (PO) อีกครั้ง', po.po_no, null);
end $$;
revoke all on function public.prod_po_reopen(text, text, bigint) from public, anon, authenticated;
grant execute on function public.prod_po_reopen(text, text, bigint) to authenticated;

create or replace function public.prod_po_delete(p_email text, p_bu text, p_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare po public.prod_purchase_orders;
begin
  perform public.prod_po_assert(p_email, p_bu);
  select * into po from public.prod_purchase_orders where id = p_id and bu = p_bu for update;
  if not found then raise exception using message = 'ไม่พบ PO'; end if;
  if exists (select 1 from public.prod_supplier_intakes where po_id = po.id) then raise exception using message = 'ลบไม่ได้ — PO นี้มีการรับของแล้ว (ใช้ "ปิด PO" แทน)'; end if;
  if btrim(coalesce(p_reason, '')) = '' then raise exception using message = 'กรุณาระบุเหตุผลที่ลบ PO'; end if;
  delete from public.prod_purchase_orders where id = po.id;
  perform public.prod_log(p_email, 'ลบใบสั่งซื้อ (PO)', po.po_no, btrim(p_reason));
end $$;
revoke all on function public.prod_po_delete(text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.prod_po_delete(text, text, bigint, text) to authenticated;

-- ---------- 5) รับจาก Supplier: อ้างอิง PO ----------
drop function if exists public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, text, text);

create or replace function public.prod_receive_supplier(p_email text, p_bu text, p_on date, p_supplier text, p_variety text, p_sent integer, p_rejected integer, p_reason text, p_unit_cost numeric, p_note text,
  p_batch text default null, p_po text default null, p_dn text default null, p_po_id bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_in jsonb; v_pass int; v_id text; v_back boolean; b public.prod_batches%rowtype;
        po public.prod_purchase_orders; pl public.prod_po_lines; v_rec int; v_other text; v_is_rnd boolean;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception using message = 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  v_is_rnd := lower(btrim(p_supplier)) = 'r&d';
  v_pass := p_sent - coalesce(p_rejected, 0);
  if p_batch is not null then
    select * into b from public.prod_batches where batch_id = p_batch and bu = p_bu for update;
    if not found then raise exception using message = format('ไม่พบ Batch %s', p_batch); end if;
    if b.kind <> 'in_sup' then raise exception using message = 'เติมเข้าได้เฉพาะ Batch รอเปลี่ยนถุง (จาก Supplier)'; end if;
    if b.variety is distinct from btrim(p_variety) then raise exception using message = format('สายพันธุ์ไม่ตรงกับ Batch %s — เติมได้เฉพาะสายพันธุ์เดียวกัน', p_batch); end if;
    if public.prod_batch_left(p_batch) < 1 then raise exception using message = format('Batch %s เปลี่ยนถุงเสร็จสิ้นแล้ว — เติมเพิ่มไม่ได้', p_batch); end if;
  end if;
  -- อ้างอิง PO
  if v_is_rnd then
    if p_po_id is not null then raise exception using message = 'การรับจาก R&D ไม่ใช้ PO'; end if;
  elsif p_po_id is not null then
    select * into po from public.prod_purchase_orders where id = p_po_id and bu = p_bu for update;
    if not found then raise exception using message = 'ไม่พบ PO ที่อ้างอิง'; end if;
    if po.status <> 'open' then raise exception using message = format('PO %s ไม่ได้อยู่ในสถานะรับอยู่ (รับครบ/ปิดแล้ว)', po.po_no); end if;
    if lower(btrim(po.supplier)) <> lower(btrim(p_supplier)) then raise exception using message = format('PO %s เป็นของ %s ไม่ใช่ %s', po.po_no, po.supplier, btrim(p_supplier)); end if;
    select * into pl from public.prod_po_lines where po_id = po.id and btrim(variety) = btrim(p_variety);
    if not found then raise exception using message = format('PO %s ไม่มีสายพันธุ์นี้', po.po_no); end if;
    v_rec := public.prod_po_received(po.id, pl.variety);
    if v_pass > pl.qty - v_rec then
      raise exception using message = format('เกินจำนวนที่สั่งใน PO %s — สายพันธุ์นี้สั่ง %s รับแล้ว %s เหลือรับได้ %s ต้น (ผ่านเกณฑ์ครั้งนี้ %s ต้น)', po.po_no, pl.qty, v_rec, pl.qty - v_rec, v_pass);
    end if;
  else
    select p2.po_no into v_other from public.prod_purchase_orders p2
      join public.prod_po_lines l2 on l2.po_id = p2.id
     where p2.bu = p_bu and p2.status = 'open' and lower(btrim(p2.supplier)) = lower(btrim(p_supplier)) and btrim(l2.variety) = btrim(p_variety)
       and l2.qty > public.prod_po_received(p2.id, l2.variety)
     order by p2.issued_on, p2.id limit 1;
    if v_other is not null then
      raise exception using message = format('มี PO ที่ยังรับไม่ครบของ %s สายพันธุ์นี้ (%s) — ต้องเลือกอ้างอิง PO ตอนรับ', btrim(p_supplier), v_other);
    end if;
  end if;

  v_in := public.prod_intake_supplier(p_email, p_bu, p_on, p_supplier, p_variety, p_sent, p_rejected, p_reason, p_unit_cost, p_note);
  update public.prod_supplier_intakes set po_no = coalesce(po.po_no, nullif(btrim(p_po), '')), po_id = po.id, dn_no = nullif(btrim(p_dn), '')
   where intake_no = v_in->>'intake_no' and bu = p_bu;
  v_back := coalesce((v_in->>'backdated')::boolean, false);
  if v_pass > 0 then
    if p_batch is null then
      v_id := public.prod_new_batch(p_bu, p_on, 'in_sup', btrim(p_variety), 'ต้น', v_pass, 'IN', null, null, null, null, v_name, p_note, v_back);
    else
      v_id := p_batch;
      update public.prod_batches set start_qty = coalesce(start_qty, 0) + v_pass where batch_id = v_id;
    end if;
    insert into public.prod_batch_sources (batch_id, intake_no, qty) values (v_id, v_in->>'intake_no', v_pass);
    perform public.prod_log(p_email, case when p_batch is null then 'รับจาก Supplier เป็น Batch (รอเปลี่ยนถุง)' else 'รับจาก Supplier เติมเข้า Batch เดิม (รอเปลี่ยนถุง)' end, v_id,
      format('ผ่านเกณฑ์ %s ต้น · %s%s', v_pass, to_char(p_on, 'DD/MM/YYYY'), case when po.id is not null then ' · PO ' || po.po_no else '' end));
  end if;
  if po.id is not null then perform public.prod_po_recalc(po.id); end if;
  return jsonb_build_object('intake_no', v_in->>'intake_no', 'backdated', v_in->'backdated', 'passed', v_pass, 'batch_id', v_id, 'added', p_batch is not null, 'po_no', po.po_no);
end $$;
revoke all on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.prod_receive_supplier(text, text, date, text, text, integer, integer, text, numeric, text, text, text, text, bigint) to authenticated;

-- ---------- 6) prod_whoami: can_po ----------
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
                            'can_approve', public.prod_approver_name(p_bu) is not null,
                            'can_soil_recipe', public.has_perm('prod_soil_recipe', p_bu),
                            'can_po', public.has_perm('prod_po', p_bu));
end $$;
