-- 0051_prod_chem_bottles.sql — Production: ติดตามสารอาหารรายขวด (ยอดคงเหลือในขวดที่เบิกมาใช้) + ตัดยอดอัตโนมัติตอนเตรียมอาหารพืช
-- (Production, ผู้ใช้สั่ง 2026-12-14) ปกติเบิกเป็นขวด แต่เตรียมอาหารใช้แค่เสี้ยวของขวด → ต้องรู้ว่าแต่ละขวดเหลือเท่าไร จะได้เบิกใหม่ทัน
--  1) prod_materials.pack_qty/pack_unit = ปริมาณต่อ 1 ขวด (ตั้งที่ Item สารอาหาร; ใช้เมื่อหน่วย Item = 'ขวด')
--  2) อนุมัติใบเบิกสารอาหารหน่วยขวด → สร้างแถว prod_chem_bottles ขวดละเต็มปริมาณ (prod_decide_request)
--  3) บันทึก/แก้ไขการเตรียมอาหารพืช → จับคู่ชื่อสารในสูตรกับชื่อ/รหัส Item แล้วหักจากขวดที่เปิดอยู่ (เก่าก่อน) แปลงหน่วย mg/g/kg, mL/L ให้เอง
--     ขวดไม่พอ = หักเท่าที่มี ส่วนที่ขาดเก็บเป็นแถว shortfall (ไม่บล็อกการบันทึก); แก้ไขการเตรียมที่เปลี่ยนสูตร/ปริมาตร = คืนยอดเก่าแล้วหักใหม่
--  4) prod_set_chem_pack (ตั้งปริมาณต่อขวด), prod_chem_bottle_adjust (ปรับยอดขวดเมื่อชั่งจริงต่าง/ขวดที่เปิดก่อนใช้ระบบ)
-- กฎ GRANT: ตารางใหม่ RLS + select เฉพาะ authenticated เขียนผ่าน RPC; ฟังก์ชันใหม่ revoke all แล้ว grant เฉพาะ authenticated (helper ภายในไม่ grant)

alter table public.prod_materials add column if not exists pack_qty numeric check (pack_qty > 0);
alter table public.prod_materials add column if not exists pack_unit text;
alter table public.prod_materials drop constraint if exists prod_materials_pack_unit_check;
alter table public.prod_materials add constraint prod_materials_pack_unit_check check (pack_unit is null or pack_unit in ('mg', 'g', 'kg', 'mL', 'L'));

create table if not exists public.prod_chem_bottles (
  id         bigserial primary key,
  bu         text not null default 'BU102',
  code       text not null,
  req_no     text references public.prod_requisitions(req_no),
  capacity   numeric not null check (capacity > 0),
  remaining  numeric not null check (remaining >= 0),
  unit       text not null,
  opened_on  date not null,
  note       text,
  created_at timestamptz not null default now(),
  foreign key (bu, code) references public.prod_materials(bu, code)
);
create index if not exists prod_chem_bottles_code_idx on public.prod_chem_bottles (bu, code);

create table if not exists public.prod_chem_usage (
  id         bigserial primary key,
  bu         text not null default 'BU102',
  code       text not null,
  prep_id    text not null references public.prod_media_preps(prep_id) on update cascade on delete cascade,
  bottle_id  bigint references public.prod_chem_bottles(id),   -- null = ส่วนที่ขวดไม่พอ (shortfall)
  qty        numeric not null check (qty > 0),                  -- หน่วยเดียวกับขวด (prod_chem_bottles.unit)
  unit       text not null,
  created_at timestamptz not null default now(),
  foreign key (bu, code) references public.prod_materials(bu, code)
);
create index if not exists prod_chem_usage_prep_idx on public.prod_chem_usage (prep_id);

do $$ declare t text; begin
  foreach t in array array['prod_chem_bottles', 'prod_chem_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
revoke all on sequence public.prod_chem_bottles_id_seq, public.prod_chem_usage_id_seq from public, anon, authenticated;

-- แปลงหน่วยปริมาณ (มวล → mg, ปริมาตร → mL); คนละกลุ่ม/ไม่รู้จัก = null
create or replace function public.prod_chem_conv(p_qty numeric, p_from text, p_to text)
returns numeric language sql immutable set search_path = '' as $$
  select case
    when p_from = p_to then p_qty
    when p_from in ('mg','g','kg') and p_to in ('mg','g','kg') then
      p_qty * (case p_from when 'kg' then 1000000 when 'g' then 1000 else 1 end) / (case p_to when 'kg' then 1000000 when 'g' then 1000 else 1 end)
    when p_from in ('mL','L') and p_to in ('mL','L') then
      p_qty * (case p_from when 'L' then 1000 else 1 end) / (case p_to when 'L' then 1000 else 1 end)
    else null end;
$$;

-- คืนยอดที่เคยหักของการเตรียมนี้ แล้วหักใหม่ตามสารในสูตร (เรียกจาก prod_save_media_prep)
create or replace function public.prod_chem_apply_prep(p_bu text, p_prep text, p_ings jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare u record; e jsonb; it record; v_need numeric; v_take numeric; bt record; v_key text;
begin
  perform pg_advisory_xact_lock(hashtext('prod_chem'));
  for u in select * from public.prod_chem_usage where prep_id = p_prep and bottle_id is not null loop
    update public.prod_chem_bottles set remaining = least(capacity, remaining + u.qty) where id = u.bottle_id;
  end loop;
  delete from public.prod_chem_usage where prep_id = p_prep;
  for e in select x from jsonb_array_elements(coalesce(p_ings, '[]'::jsonb)) x loop
    v_key := lower(regexp_replace(btrim(coalesce(e->>'name', '')), '\s+', ' ', 'g'));
    continue when v_key = '';
    select m.* into it from public.prod_materials m
     where m.bu = p_bu and m.kind = 'chem' and m.pack_qty is not null
       and (lower(regexp_replace(btrim(m.name), '\s+', ' ', 'g')) = v_key or lower(m.code) = v_key)
     order by m.active desc, m.code limit 1;
    continue when not found;
    v_need := public.prod_chem_conv(nullif(e->>'amount', '')::numeric, coalesce(e->>'unit', 'g'), it.pack_unit);
    continue when v_need is null or v_need <= 0;
    for bt in select * from public.prod_chem_bottles where bu = p_bu and code = it.code and remaining > 0 order by opened_on, id for update loop
      exit when v_need <= 0;
      v_take := least(v_need, bt.remaining);
      update public.prod_chem_bottles set remaining = remaining - v_take where id = bt.id;
      insert into public.prod_chem_usage (bu, code, prep_id, bottle_id, qty, unit) values (p_bu, it.code, p_prep, bt.id, v_take, bt.unit);
      v_need := v_need - v_take;
    end loop;
    if v_need > 0 then
      insert into public.prod_chem_usage (bu, code, prep_id, bottle_id, qty, unit) values (p_bu, it.code, p_prep, null, v_need, it.pack_unit);
    end if;
  end loop;
end $$;

-- ตั้ง/ล้างปริมาณต่อขวดของ Item สารอาหาร
create or replace function public.prod_set_chem_pack(p_email text, p_bu text, p_code text, p_qty numeric, p_unit text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if not exists (select 1 from public.prod_materials where bu = p_bu and code = p_code and kind = 'chem') then raise exception 'ไม่พบสารอาหาร %', p_code; end if;
  if p_qty is null then
    update public.prod_materials set pack_qty = null, pack_unit = null where bu = p_bu and code = p_code;
  else
    if p_qty <= 0 then raise exception 'ปริมาณต่อขวดต้องมากกว่า 0'; end if;
    if p_unit is null or p_unit not in ('mg', 'g', 'kg', 'mL', 'L') then raise exception 'หน่วยปริมาณต่อขวดไม่ถูกต้อง'; end if;
    update public.prod_materials set pack_qty = p_qty, pack_unit = p_unit where bu = p_bu and code = p_code;
  end if;
  perform public.prod_log(p_email, 'ตั้งปริมาณต่อขวดสารอาหาร', p_code, case when p_qty is null then 'ล้างค่า' else format('%s %s ต่อขวด', p_qty, p_unit) end);
  return jsonb_build_object('code', p_code);
end $$;

-- ปรับยอดคงเหลือของขวด (ชั่งจริงต่าง / ขวดที่เปิดก่อนเริ่มใช้ระบบ)
create or replace function public.prod_chem_bottle_adjust(p_email text, p_bu text, p_id bigint, p_remaining numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; b public.prod_chem_bottles;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  perform pg_advisory_xact_lock(hashtext('prod_chem'));
  select * into b from public.prod_chem_bottles where id = p_id and bu = p_bu for update;
  if not found then raise exception 'ไม่พบขวด'; end if;
  if p_remaining is null or p_remaining < 0 or p_remaining > b.capacity then raise exception 'ยอดคงเหลือต้องอยู่ระหว่าง 0 ถึง % %', b.capacity, b.unit; end if;
  if nullif(btrim(p_note), '') is null then raise exception 'กรุณาระบุเหตุผลที่ปรับยอด'; end if;
  update public.prod_chem_bottles set remaining = p_remaining, note = btrim(p_note) where id = p_id;
  perform public.prod_log(p_email, 'ปรับยอดขวดสารอาหาร', b.code, format('ขวด #%s · %s → %s %s · %s', b.id, b.remaining, p_remaining, b.unit, btrim(p_note)));
  return jsonb_build_object('id', p_id, 'remaining', p_remaining);
end $$;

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
    -- สารอาหารที่ตั้งปริมาณต่อขวดไว้ (หน่วย Item = ขวด): สร้างขวดที่เบิกมาใช้ ขวดละเต็มปริมาณ ไว้ตามยอดคงเหลือรายขวด
    insert into public.prod_chem_bottles (bu, code, req_no, capacity, remaining, unit, opened_on)
    select p_bu, m.code, r.req_no, m.pack_qty, m.pack_qty, m.pack_unit, public.prod_today()
      from public.prod_materials m, generate_series(1, floor(r.qty)::int)
     where m.bu = p_bu and m.code = r.code and m.kind = 'chem' and m.pack_qty is not null and m.unit = 'ขวด';
  elsif nullif(btrim(p_note), '') is null then
    raise exception 'กรุณาระบุเหตุผลที่ไม่อนุมัติ';
  end if;
  update public.prod_requisitions set status = case when p_approve then 'อนุมัติแล้ว' else 'ไม่อนุมัติ' end,
         decided_by = v_name, decided_at = now(), decide_note = nullif(btrim(p_note), '') where req_no = r.req_no;
  perform public.prod_log(v_email, case when p_approve then 'อนุมัติใบเบิกวัสดุ' else 'ไม่อนุมัติใบเบิกวัสดุ' end, r.req_no,
    format('%s · %s%s', r.code, r.qty, case when nullif(btrim(p_note), '') is not null then ' · ' || btrim(p_note) else '' end));
  return jsonb_build_object('req_no', r.req_no, 'approved', p_approve);
end $$;

create or replace function public.prod_save_media_prep(p_email text, p_bu text, p_prep_id text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_who text := public.prod_resolve_email(p_email, p_bu);
  v_medium text := nullif(btrim(p_data->>'medium'), '');
  v_on date; v_vol numeric; v_fill numeric; v_n numeric; v_ph numeric; v_ph0 numeric;
  v_size text := nullif(btrim(p_data->>'bottle_size'), '');
  v_by text := nullif(btrim(p_data->>'preparer'), '');
  v_note text := nullif(btrim(p_data->>'note'), '');
  v_agent text := coalesce(nullif(btrim(p_data->>'ph_agent'), ''), 'none');
  v_check boolean := coalesce(p_data->>'checklist_ok', 'false') = 'true';
  v_meter boolean := coalesce(p_data->>'ph_meter_ok', 'false') = 'true';
  old_row public.prod_media_preps; m public.rnd_media; v_id text; v_ings jsonb; v_recalc boolean; v_back boolean;
begin
  if v_who is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  begin
    v_on   := nullif(p_data->>'prepared_on', '')::date;
    v_vol  := nullif(p_data->>'volume_l', '')::numeric;
    v_fill := nullif(p_data->>'fill_ml', '')::numeric;
    v_n    := nullif(p_data->>'bottles', '')::numeric;
    v_ph   := nullif(p_data->>'ph', '')::numeric;
    v_ph0  := nullif(p_data->>'ph_before', '')::numeric;
  exception when others then
    raise exception 'ข้อมูลตัวเลข/วันที่ไม่ถูกต้อง';
  end;
  if v_medium is null then raise exception 'กรุณาเลือกสูตรอาหาร'; end if;
  v_back := public.prod_check_date(v_on, null, '');
  if v_vol is null or v_vol <= 0 or v_vol > 10000 then raise exception 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร'; end if;
  if v_size is null or v_size not in ('4 oz', '8 oz', '12 oz') then raise exception 'กรุณาเลือกขนาดขวด'; end if;
  if v_fill is not null and (v_fill <= 0 or v_fill > 2000) then raise exception 'ปริมาตรต่อขวดไม่ถูกต้อง'; end if;
  if v_n is null or v_n <= 0 or v_n <> trunc(v_n) or v_n > 1000000 then raise exception 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0'; end if;
  if v_agent not in ('none', 'NaOH', 'KOH', 'HCl') then raise exception 'สารที่ใช้ปรับ pH ไม่ถูกต้อง'; end if;
  if not v_meter then raise exception 'กรุณายืนยันว่าสอบเทียบเครื่องวัด pH แล้ว'; end if;
  if v_ph is null then raise exception 'กรุณากรอกค่า pH ที่วัดได้หลังปรับ'; end if;
  if v_ph < 0 or v_ph > 14 or (v_ph0 is not null and (v_ph0 < 0 or v_ph0 > 14)) then raise exception 'ค่า pH ต้องอยู่ระหว่าง 0–14'; end if;
  if length(coalesce(v_by, '')) > 100 or length(coalesce(v_note, '')) > 500 then raise exception 'ข้อความยาวเกินไป'; end if;
  v_by := coalesce(v_by, v_who);

  if p_prep_id is not null then
    perform pg_advisory_xact_lock(hashtext('prod_media_prep:' || p_prep_id));
    select * into old_row from public.prod_media_preps where prep_id = p_prep_id and bu = p_bu for update;
    if old_row.prep_id is null then raise exception 'ไม่พบรายการเตรียมอาหาร %', p_prep_id; end if;
  end if;
  select * into m from public.rnd_media where name = v_medium;
  if m.name is null then raise exception 'ไม่พบสูตร "%"', v_medium; end if;
  if m.active is false and v_medium is distinct from old_row.medium then raise exception 'สูตร "%" ปิดใช้งานแล้ว', v_medium; end if;
  if m.ph_min is not null and m.ph_max is not null and (v_ph < m.ph_min or v_ph > m.ph_max) then
    raise exception 'pH ที่วัดได้ % อยู่นอกช่วงของสูตร (%–%) — ปรับ pH ใหม่ก่อนบันทึก', v_ph, m.ph_min, m.ph_max;
  end if;
  v_recalc := p_prep_id is null or v_medium <> old_row.medium or v_vol <> old_row.volume_l;
  if v_recalc then
    if not v_check then raise exception 'กรุณาติ๊กเช็คลิสต์สารให้ครบทุกรายการ'; end if;
    v_ings := public.lab_recipe_scale(m.ingredients, v_vol);
  else
    v_ings := old_row.ingredients; v_check := coalesce(old_row.checklist_ok, v_check);
  end if;

  if p_prep_id is null then
    v_id := public.prod_next_no('PF', v_on, 'prod_media_preps', 'prep_id');
    insert into public.prod_media_preps (prep_id, bu, medium, base, ingredients, prepared_on, backdated, volume_l, bottle_size, fill_ml, bottles, ph,
                                         ph_before, ph_agent, ph_meter_ok, checklist_ok, ph_min, ph_max, preparer, recorder, note)
    values (v_id, p_bu, v_medium, m.base, v_ings, v_on, v_back, v_vol, v_size, v_fill, v_n, v_ph,
            v_ph0, v_agent, v_meter, v_check, m.ph_min, m.ph_max, v_by, v_who, v_note);
    perform public.prod_log(p_email, 'บันทึกการเตรียมอาหารพืช', v_id,
      format('%s · เตรียม %s · %s ลิตร · %s ขวด (%s)%s · pH %s→%s (%s) · เช็คลิสต์ครบ', v_medium, to_char(v_on, 'DD/MM/YYYY'), v_vol, v_n, v_size,
             case when v_back then ' · บันทึกย้อนหลัง' else '' end, coalesce(v_ph0::text, '-'), v_ph, v_agent));
    perform public.prod_chem_apply_prep(p_bu, v_id, v_ings);
    return v_id;
  end if;
  update public.prod_media_preps set medium = v_medium, base = case when v_recalc then m.base else old_row.base end, ingredients = v_ings,
         prepared_on = v_on, backdated = v_back, volume_l = v_vol, bottle_size = v_size, fill_ml = v_fill, bottles = v_n, ph = v_ph,
         ph_before = v_ph0, ph_agent = v_agent, ph_meter_ok = v_meter, checklist_ok = v_check,
         ph_min = m.ph_min, ph_max = m.ph_max, preparer = v_by, note = v_note, updated_at = now()
   where prep_id = p_prep_id;
  if v_recalc then perform public.prod_chem_apply_prep(p_bu, p_prep_id, v_ings); end if;
  perform public.prod_log(p_email, 'แก้ไขการเตรียมอาหารพืช', p_prep_id, jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_prep_id;
end $$;

-- ---------- GRANT ----------
revoke all on function public.prod_chem_conv(numeric, text, text) from public, anon, authenticated;
revoke all on function public.prod_chem_apply_prep(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.prod_set_chem_pack(text, text, text, numeric, text) from public, anon, authenticated;
revoke all on function public.prod_chem_bottle_adjust(text, text, bigint, numeric, text) from public, anon, authenticated;
revoke all on function public.prod_decide_request(text, text, boolean, text) from public, anon, authenticated;
revoke all on function public.prod_save_media_prep(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.prod_set_chem_pack(text, text, text, numeric, text) to authenticated;
grant execute on function public.prod_chem_bottle_adjust(text, text, bigint, numeric, text) to authenticated;
grant execute on function public.prod_decide_request(text, text, boolean, text) to authenticated;
grant execute on function public.prod_save_media_prep(text, text, text, jsonb) to authenticated;
