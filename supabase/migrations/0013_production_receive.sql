-- 0013_production_receive.sql — หน้า Production (/production/): ตรวจรับการส่งมอบจาก R&D เข้าเป็น Batch
-- ต้องรันหลัง 0008 (RBAC/lab_staff/audit_log), 0009 (lab_resolve_email), 0012 (ledger ขวดของ LAB)
-- เพิ่มอย่างเดียว ไม่ลบ/แก้ข้อมูลเดิม — รันซ้ำได้
--
-- ข้อตกลงกับผู้ใช้ (2026-10-08):
--   - ลิงก์แยก /production/ เข้าด้วยอีเมลอย่างเดียวแบบเดียวกับ /lab/
--     อีเมลที่ใช้ได้ = เจ้าหน้าที่ใน lab_staff ที่ติ๊กทีม "Production" (teams มี 'prod') หรือบัญชีที่ Role มีสิทธิ์ prod_entry
--   - เลือกใบส่งมอบที่รอรับได้หลายใบ (ข้าม Lot ได้) แล้วรับเข้าเป็น Batch เดียว — Batch จำว่ามาจากใบ/Lot ไหน
--   - ระบุจำนวนขวดที่รับจริงต่อใบ (≤ ที่ส่ง) ส่วนต่างถือเป็นของเสียตอนรับ (ไม่คืน R&D)
--   - ตีกลับทั้งใบได้พร้อมเหตุผล → ขวดกลับไปอยู่ตำแหน่งเดิมของ Lot ฝั่ง R&D เอง (ledger 0012 ไม่นับใบที่ 'ตีกลับ')
--     ถ้า Lot ถูกปิดอัตโนมัติไปแล้ว (ส่งมอบหมด) ระบบเปิด Lot กลับให้ — Lot ที่ปิดด้วยมือ (ยกเลิก Lot) ยังปิดอยู่

-- ---------- สิทธิ์ใหม่ prod_entry ----------
do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.app_role_perms'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%org_edit%' loop
    execute format('alter table public.app_role_perms drop constraint %I', c);
  end loop;
end $$;
alter table public.app_role_perms add constraint app_role_perms_perm_check
  check (perm in ('org_edit','process_edit','lab_entry','lab_view','prod_entry','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB' when 'lab_view' then 'ดูข้อมูล LAB'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ---------- audit_log: หมวดใหม่ 'production' ----------
do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.audit_log'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%category%' loop
    execute format('alter table public.audit_log drop constraint %I', c);
  end loop;
end $$;
alter table public.audit_log add constraint audit_log_category_check
  check (category in ('lab','access','production'));

-- ---------- เจ้าหน้าที่ (อีเมลอย่างเดียว): ทีม LAB / Production — 1 คนติ๊กได้ทั้งสองทีม ----------
alter table public.lab_staff add column if not exists teams text[] not null default '{lab}';
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.lab_staff'::regclass and conname = 'lab_staff_teams_check') then
    alter table public.lab_staff add constraint lab_staff_teams_check
      check (cardinality(teams) > 0 and teams <@ array['lab','prod']::text[]);
  end if;
end $$;

-- LAB: เฉพาะเจ้าหน้าที่ทีม LAB (เดิมทุกแถวเป็น LAB อยู่แล้วจาก default)
create or replace function public.lab_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.name from public.lab_staff s
      where s.email = lower(btrim(p_email)) and s.bu = p_bu and s.is_active and 'lab' = any(s.teams)),
    (select coalesce(nullif(btrim(p.display_name), ''), u.email)
       from auth.users u
       join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
      where lower(u.email) = lower(btrim(p_email))
        and exists (select 1 from public.app_user_roles ur
                      join public.app_role_perms rp on rp.role_id = ur.role_id
                     where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
      limit 1));
$$;
revoke all on function public.lab_resolve_email(text, text) from public, anon, authenticated;

create or replace function public.prod_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.name from public.lab_staff s
      where s.email = lower(btrim(p_email)) and s.bu = p_bu and s.is_active and 'prod' = any(s.teams)),
    (select coalesce(nullif(btrim(p.display_name), ''), u.email)
       from auth.users u
       join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
      where lower(u.email) = lower(btrim(p_email))
        and exists (select 1 from public.app_user_roles ur
                      join public.app_role_perms rp on rp.role_id = ur.role_id
                     where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'))
      limit 1));
$$;
revoke all on function public.prod_resolve_email(text, text) from public, anon, authenticated;

-- หน้า Admin: เพิ่ม/แก้เจ้าหน้าที่พร้อมทีม (p_teams = null → แถวใหม่เป็น LAB, แถวเดิมคงทีมเดิม)
drop function if exists public.admin_save_lab_staff(text, text, text, text, boolean);
create or replace function public.admin_save_lab_staff(p_old_email text, p_email text, p_name text, p_bu text, p_active boolean,
                                                       p_teams text[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email)); v_old public.lab_staff%rowtype; v_parts text[] := '{}';
  v_teams text[];
  team_label text := '';
begin
  perform public.admin_assert_manager();
  if p_teams is not null then
    select coalesce(array_agg(t order by t), '{}') into v_teams from (select distinct t from unnest(p_teams) t) x;
    if cardinality(v_teams) = 0 then raise exception 'เลือกทีมอย่างน้อย 1 ทีม'; end if;
    if not (v_teams <@ array['lab','prod']::text[]) then raise exception 'ทีมไม่ถูกต้อง'; end if;
  end if;
  if p_old_email is null then
    if exists (select 1 from public.lab_staff where email = v_email) then
      raise exception 'มีอีเมลนี้ในรายชื่อแล้ว';
    end if;
    v_teams := coalesce(v_teams, '{lab}');
    insert into public.lab_staff (email, name, bu, is_active, teams)
    values (v_email, btrim(p_name), coalesce(p_bu, 'BU102'), coalesce(p_active, true), v_teams);
    perform public.admin_log('เพิ่มเจ้าหน้าที่', v_email,
      btrim(p_name) || ' · ' || coalesce(p_bu, 'BU102') || ' · ทีม ' ||
      array_to_string(array(select case t when 'lab' then 'LAB' else 'Production' end from unnest(v_teams) t), '/'));
  else
    select * into v_old from public.lab_staff where email = lower(btrim(p_old_email));
    if v_old.email is null then raise exception 'ไม่พบเจ้าหน้าที่'; end if;
    if v_email <> v_old.email and exists (select 1 from public.lab_staff where email = v_email) then
      raise exception 'มีอีเมลนี้ในรายชื่อแล้ว';
    end if;
    v_teams := coalesce(v_teams, v_old.teams);
    update public.lab_staff
       set email = v_email, name = btrim(p_name), bu = coalesce(p_bu, v_old.bu),
           is_active = coalesce(p_active, v_old.is_active), teams = v_teams, updated_at = now()
     where email = v_old.email;
    if v_email <> v_old.email then v_parts := v_parts || ('อีเมล: ' || v_old.email || ' → ' || v_email); end if;
    if btrim(p_name) <> v_old.name then v_parts := v_parts || ('ชื่อ: ' || v_old.name || ' → ' || btrim(p_name)); end if;
    if coalesce(p_bu, v_old.bu) <> v_old.bu then v_parts := v_parts || ('BU: ' || v_old.bu || ' → ' || p_bu); end if;
    if v_teams is distinct from v_old.teams then
      v_parts := v_parts || ('ทีม: ' ||
        array_to_string(array(select case t when 'lab' then 'LAB' else 'Production' end from unnest(v_old.teams) t), '/') || ' → ' ||
        array_to_string(array(select case t when 'lab' then 'LAB' else 'Production' end from unnest(v_teams) t), '/'));
    end if;
    if coalesce(p_active, v_old.is_active) <> v_old.is_active then
      v_parts := v_parts || case when p_active then 'เปิดใช้งาน' else 'ปิดใช้งาน' end;
    end if;
    if array_length(v_parts, 1) > 0 then
      perform public.admin_log('แก้ไขเจ้าหน้าที่', v_email, array_to_string(v_parts, ' · '));
    end if;
  end if;
end;
$$;
revoke all on function public.admin_save_lab_staff(text, text, text, text, boolean, text[]) from public, anon;
grant execute on function public.admin_save_lab_staff(text, text, text, text, boolean, text[]) to authenticated;

-- ---------- Batch ของ Production ----------
create table if not exists public.prod_batches (
  batch_id    text primary key,                 -- PB-YYMM-NNN (เดือนของวันที่รับ)
  bu          text not null default 'BU102',
  received_on date not null,
  receiver    text not null,
  note        text,
  created_at  timestamptz not null default now(),
  backdated   boolean not null default false
);
alter table public.prod_batches enable row level security;
drop policy if exists prod_batches_read on public.prod_batches;
create policy prod_batches_read on public.prod_batches for select using (true);
grant select on public.prod_batches to anon, authenticated;

alter table public.rnd_deliveries add column if not exists batch_id text references public.prod_batches(batch_id);
alter table public.rnd_deliveries add column if not exists reviewed_at timestamptz;   -- เวลาที่กดรับ/ตีกลับจริง
alter table public.rnd_deliveries add column if not exists reject_reason text;

-- ---------- หน้า /production/ เรียกตอนกรอกอีเมลเข้า ----------
create or replace function public.prod_check_email(p_email text, p_bu text default 'BU102')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if p_email is null or lower(btrim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'รูปแบบอีเมลไม่ถูกต้อง';
  end if;
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then
    raise exception 'อีเมลนี้ยังไม่มีสิทธิ์กรอกข้อมูล Production — ติดต่อผู้ดูแลระบบ';
  end if;
  return jsonb_build_object('email', lower(btrim(p_email)), 'name', v_name, 'bu', p_bu);
end;
$$;
revoke all on function public.prod_check_email(text, text) from public;
grant execute on function public.prod_check_email(text, text) to anon, authenticated;

-- ---------- รับเข้าเป็น Batch ----------
-- p_items = [{delivery_no, lot_id, received}] — ทุกใบต้องสถานะ 'รอ Production ยืนยันรับ', 1 ≤ received ≤ ที่ส่ง
create or replace function public.prod_receive(p_email text, p_bu text, p_received_on date, p_items jsonb, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_back boolean; v_prefix text; v_seq int; v_id text;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  it record; d public.rnd_deliveries%rowtype;
  v_sent numeric := 0; v_got numeric := 0; v_list text[] := '{}';
begin
  v_name := public.prod_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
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
  -- กันสองคนรับใบเดียวกันพร้อมกัน
  perform pg_advisory_xact_lock(hashtext('rnd_delivery_review'));

  for it in select x->>'delivery_no' as no, x->>'lot_id' as lot, x->>'received' as got from jsonb_array_elements(p_items) x loop
    select * into d from public.rnd_deliveries where delivery_no = it.no and lot_id = it.lot for update;
    if not found then raise exception 'ไม่พบใบส่งมอบ % (%)', coalesce(it.no, ''), coalesce(it.lot, ''); end if;
    if d.status <> 'รอ Production ยืนยันรับ' then raise exception 'ใบส่งมอบ % สถานะ "%" แล้ว', d.delivery_no, d.status; end if;
    if it.got is null or it.got !~ '^\d+$' then raise exception 'ใบ %: จำนวนที่รับต้องเป็นจำนวนเต็ม', d.delivery_no; end if;
    if it.got::numeric < 1 then raise exception 'ใบ %: จำนวนที่รับต้องมากกว่า 0 (ถ้าไม่รับเลยให้ใช้ "ตีกลับ")', d.delivery_no; end if;
    if it.got::numeric > d.sent_bottles then raise exception 'ใบ %: รับได้ไม่เกินที่ส่ง (% ขวด)', d.delivery_no, d.sent_bottles; end if;
    if p_received_on < d.sent_on then
      raise exception 'วันที่รับต้องไม่ก่อนวันที่ส่งของใบ % (%)', d.delivery_no, to_char(d.sent_on, 'DD/MM/YYYY');
    end if;
    v_sent := v_sent + d.sent_bottles; v_got := v_got + it.got::numeric;
  end loop;

  v_back := p_received_on <> v_today;
  v_prefix := 'PB-' || to_char(p_received_on, 'YYMM') || '-';
  perform pg_advisory_xact_lock(hashtext('prod_batch_no:' || v_prefix));
  select coalesce(max(substring(batch_id from '-(\d+)$')::int), 0) + 1 into v_seq
    from public.prod_batches where batch_id like v_prefix || '%' and batch_id ~ '^PB-\d{4}-\d+$';
  v_id := v_prefix || lpad(v_seq::text, 3, '0');
  insert into public.prod_batches (batch_id, bu, received_on, receiver, note, created_at, backdated)
  values (v_id, p_bu, p_received_on, v_name, nullif(btrim(p_note), ''), now(), v_back);

  for it in select x->>'delivery_no' as no, x->>'lot_id' as lot, (x->>'received')::numeric as got from jsonb_array_elements(p_items) x loop
    update public.rnd_deliveries
       set status = 'Production รับแล้ว', received_on = p_received_on, received_bottles = it.got,
           receiver = v_name, batch_id = v_id, reviewed_at = now()
     where delivery_no = it.no and lot_id = it.lot;
    v_list := v_list || (it.no || ' ' || it.lot || ' ' || it.got || ' ขวด');
  end loop;

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'production', 'รับเข้า Batch', v_id,
          format('%s ใบ · รับ %s จากที่ส่ง %s ขวด · %s%s · %s', jsonb_array_length(p_items), v_got, v_sent,
                 to_char(p_received_on, 'DD/MM/YYYY'), case when v_back then ' · บันทึกย้อนหลัง' else '' end,
                 array_to_string(v_list, ', ')));
  return jsonb_build_object('batch_id', v_id, 'backdated', v_back, 'received', v_got, 'sent', v_sent);
end;
$$;
revoke all on function public.prod_receive(text, text, date, jsonb, text) from public;
grant execute on function public.prod_receive(text, text, date, jsonb, text) to anon, authenticated;

-- ---------- ตีกลับทั้งใบ ----------
create or replace function public.prod_reject(p_email text, p_bu text, p_delivery_no text, p_lot text, p_on date, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email));
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  d public.rnd_deliveries%rowtype; c public.rnd_closures%rowtype; v_reopened boolean := false;
begin
  v_name := public.prod_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล Production'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'กรุณาระบุเหตุผลที่ตีกลับ'; end if;
  if p_on is null then raise exception 'กรุณาระบุวันที่'; end if;
  if p_on > v_today then raise exception 'วันที่ต้องไม่เกินวันนี้'; end if;
  perform pg_advisory_xact_lock(hashtext('rnd_delivery_review'));
  perform pg_advisory_xact_lock(hashtext('rnd_lot:' || p_lot));
  select * into d from public.rnd_deliveries where delivery_no = p_delivery_no and lot_id = p_lot for update;
  if not found then raise exception 'ไม่พบใบส่งมอบ % (%)', coalesce(p_delivery_no, ''), coalesce(p_lot, ''); end if;
  if d.status <> 'รอ Production ยืนยันรับ' then raise exception 'ใบส่งมอบ % สถานะ "%" แล้ว', d.delivery_no, d.status; end if;
  if p_on < d.sent_on then raise exception 'วันที่ตีกลับต้องไม่ก่อนวันที่ส่ง (%)', to_char(d.sent_on, 'DD/MM/YYYY'); end if;

  update public.rnd_deliveries
     set status = 'ตีกลับ', received_on = p_on, received_bottles = 0, receiver = v_name,
         reject_reason = btrim(p_reason), reviewed_at = now()
   where delivery_no = d.delivery_no and lot_id = d.lot_id;

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'production', 'ตีกลับใบส่งมอบ', d.lot_id,
          format('%s · %s ขั้น %s · %s ขวดกลับ R&D · %s · เหตุผล: %s', d.delivery_no, d.cycle, coalesce(d.from_step, '?'),
                 d.sent_bottles, to_char(p_on, 'DD/MM/YYYY'), btrim(p_reason)));

  -- Lot ที่ระบบปิดเองเพราะขวดหมด → ขวดกลับมาแล้ว เปิด Lot กลับ
  select * into c from public.rnd_closures where lot_id = d.lot_id;
  if found and c.auto and public.lab_lot_balance(d.lot_id) > 0 then
    delete from public.rnd_closures where lot_id = d.lot_id;
    v_reopened := true;
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (v_email, 'lab_email', 'production', 'เปิด Lot กลับ (ตีกลับ)', d.lot_id,
            'เดิมปิดอัตโนมัติ "' || c.result || '" ' || to_char(c.closed_on, 'DD/MM/YYYY'));
  end if;
  return jsonb_build_object('delivery_no', d.delivery_no, 'returned', d.sent_bottles, 'reopened', v_reopened);
end;
$$;
revoke all on function public.prod_reject(text, text, text, text, date, text) from public;
grant execute on function public.prod_reject(text, text, text, text, date, text) to anon, authenticated;
