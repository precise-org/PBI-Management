-- 0040_prod_media_soil.sql — Production: จัดการอาหารพืช + เตรียมวัสดุปลูก + สูตรดิน (Session Data Entry, ผู้ใช้สั่ง 2026-11-27)
-- ผู้ใช้กำหนด:
--   - จัดการอาหารพืช = สต็อกสารอาหาร / เบิกใช้สารอาหาร / เตรียมอาหารพืช (แบบเดียวกับ R&D)
--       สต็อก + ใบเบิก ใช้ตารางเดียวกับวัสดุปลูก (prod_materials.kind = 'chem') — ตัดสต็อกตอนหัวหน้าการผลิตอนุมัติใบเบิก (เหมือนวัสดุ)
--       เตรียมอาหารพืช ใช้สูตรชุดเดียวกับ R&D (rnd_media, รหัส M) — บันทึกการเตรียมอย่างเดียว ไม่ตัดสต็อกซ้ำ ไม่ผูก Batch
--   - จัดการวัสดุปลูก + เตรียมวัสดุปลูก ตามสูตรดิน (prod_soil_recipes) — สูตรดินตั้งโดย "หัวหน้าสายการผลิตนอกห้องทดลอง"
--       = สิทธิ์ใหม่ prod_soil_recipe (ราย BU) — บันทึกการเตรียมอย่างเดียว ไม่ตัดสต็อก ไม่ผูก Batch
-- GRANT: ตารางใหม่อ่านได้เฉพาะ authenticated, เขียนผ่าน RPC เท่านั้น; ฟังก์ชันทุกตัว revoke จาก public/anon/authenticated ก่อน
-- รันซ้ำได้

-- ---------- 1) สิทธิ์ prod_soil_recipe ----------
alter table public.app_role_perms drop constraint if exists app_role_perms_perm_check;
alter table public.app_role_perms add constraint app_role_perms_perm_check
  check (perm in ('org_edit','process_edit','lab_entry','lab_recipe','prod_entry','prod_approve','prod_soil_recipe','plan_edit','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB'
    when 'lab_recipe' then 'ตั้งสูตรอาหาร LAB'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'prod_approve' then 'อนุมัติ Production (หัวหน้าการผลิต)'
    when 'prod_soil_recipe' then 'ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)'
    when 'plan_edit' then 'แก้แผนการผลิต / จัดการเจ้าหน้าที่'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ---------- 2) ตาราง ----------
-- 2.1 Item สต็อก: วัสดุปลูก (material) / สารอาหาร (chem)
alter table public.prod_materials add column if not exists kind text not null default 'material';
alter table public.prod_materials drop constraint if exists prod_materials_kind_check;
alter table public.prod_materials add constraint prod_materials_kind_check check (kind in ('material', 'chem'));

-- 2.2 เตรียมอาหารพืชของ Production (PM-YYMM-NNN ลำดับร่วมกับ R&D ไม่ได้ — คนละตาราง จึงใช้ PF-)
create table if not exists public.prod_media_preps (
  prep_id      text primary key,             -- PF-YYMM-NNN
  bu           text not null default 'BU102',
  medium       text not null references public.rnd_media(name) on update cascade,
  base         text,
  ingredients  jsonb not null default '[]'::jsonb,
  prepared_on  date not null,
  backdated    boolean not null default false,
  volume_l     numeric not null check (volume_l > 0),
  bottle_size  text not null check (bottle_size in ('4 oz', '8 oz', '12 oz')),
  fill_ml      numeric check (fill_ml > 0),
  bottles      integer not null check (bottles > 0),
  ph           numeric not null check (ph between 0 and 14),
  ph_before    numeric check (ph_before between 0 and 14),
  ph_agent     text not null default 'none' check (ph_agent in ('none', 'NaOH', 'KOH', 'HCl')),
  ph_meter_ok  boolean not null default false,
  checklist_ok boolean not null default false,
  ph_min       numeric,
  ph_max       numeric,
  preparer     text not null,
  recorder     text not null,
  note         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz
);

-- 2.3 สูตรดิน (S1, S2, …) — ส่วนประกอบสำหรับปริมาณที่ได้ 1 ครั้ง (yield_qty yield_unit)
create table if not exists public.prod_soil_recipes (
  bu          text not null default 'BU102',
  code        text not null,
  name        text not null,
  yield_qty   numeric not null check (yield_qty > 0),
  yield_unit  text not null,
  components  jsonb not null default '[]'::jsonb,   -- [{name, amount, unit, material}]
  note        text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  created_by  text,
  updated_at  timestamptz,
  updated_by  text,
  primary key (bu, code)
);

-- 2.4 เตรียมวัสดุปลูก (SP-YYMM-NNN)
create table if not exists public.prod_soil_preps (
  prep_no      text primary key,
  bu           text not null default 'BU102',
  recipe       text not null,
  recipe_name  text not null,
  prepared_on  date not null,
  backdated    boolean not null default false,
  qty          numeric not null check (qty > 0),
  unit         text not null,
  components   jsonb not null default '[]'::jsonb, -- ปริมาณที่ใช้จริงตามสูตร × ปริมาณที่เตรียม
  checklist_ok boolean not null default false,
  preparer     text not null,
  recorder     text not null,
  note         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz,
  foreign key (bu, recipe) references public.prod_soil_recipes(bu, code) on update cascade
);

do $$ declare t text; begin
  foreach t in array array['prod_media_preps','prod_soil_recipes','prod_soil_preps'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------- 3) Item สต็อก: เพิ่มชนิด ----------
drop function if exists public.prod_save_material(text, text, text, text, text, text, numeric, numeric, boolean, text);
create or replace function public.prod_save_material(p_email text, p_bu text, p_old_code text, p_code text, p_name text, p_unit text,
                                                     p_min numeric, p_opening numeric, p_active boolean, p_note text, p_kind text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_code text := upper(btrim(coalesce(p_code, ''))); v_kind text := coalesce(nullif(btrim(p_kind), ''), 'material'); v_lbl text;
begin
  v_name := public.prod_resolve_email(p_email, p_bu);
  if v_name is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  if v_kind not in ('material', 'chem') then raise exception 'ชนิดของ Item ไม่ถูกต้อง'; end if;
  if v_code !~ '^[A-Z0-9][A-Z0-9_-]{0,19}$' then raise exception 'รหัสใช้ตัวอักษรอังกฤษ ตัวเลข - _ ไม่เกิน 20 ตัว'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'กรุณาระบุชื่อ'; end if;
  if nullif(btrim(p_unit), '') is null then raise exception 'กรุณาระบุหน่วย'; end if;
  if coalesce(p_min, 0) < 0 then raise exception 'สต็อกขั้นต่ำต้องไม่ติดลบ'; end if;
  perform pg_advisory_xact_lock(hashtext('prod_material'));
  if p_old_code is null then
    if exists (select 1 from public.prod_materials where bu = p_bu and code = v_code) then raise exception 'มีรหัส % แล้ว', v_code; end if;
    if coalesce(p_opening, 0) < 0 then raise exception 'ยอดยกมาต้องไม่ติดลบ'; end if;
    insert into public.prod_materials (bu, code, name, unit, min_qty, active, note, kind)
    values (p_bu, v_code, btrim(p_name), btrim(p_unit), coalesce(p_min, 0), true, nullif(btrim(p_note), ''), v_kind);
    if coalesce(p_opening, 0) > 0 then
      insert into public.prod_material_moves (bu, code, kind, qty, on_date, recorder, note) values (p_bu, v_code, 'opening', p_opening, public.prod_today(), v_name, 'ยอดยกมา');
    end if;
    v_lbl := case v_kind when 'chem' then 'สารอาหาร' else 'วัสดุปลูก' end;
    perform public.prod_log(p_email, 'เพิ่ม' || v_lbl, v_code, format('%s · %s · ขั้นต่ำ %s · ยอดยกมา %s', btrim(p_name), btrim(p_unit), coalesce(p_min, 0), coalesce(p_opening, 0)));
  else
    if v_code <> upper(btrim(p_old_code)) then raise exception 'เปลี่ยนรหัสไม่ได้'; end if;
    update public.prod_materials set name = btrim(p_name), unit = btrim(p_unit), min_qty = coalesce(p_min, 0), active = coalesce(p_active, true), note = nullif(btrim(p_note), '')
     where bu = p_bu and code = v_code returning kind into v_kind;
    if not found then raise exception 'ไม่พบรหัส %', v_code; end if;
    v_lbl := case v_kind when 'chem' then 'สารอาหาร' else 'วัสดุปลูก' end;
    perform public.prod_log(p_email, 'แก้ไข' || v_lbl, v_code, format('%s · %s · ขั้นต่ำ %s%s', btrim(p_name), btrim(p_unit), coalesce(p_min, 0), case when coalesce(p_active, true) then '' else ' · ปิดใช้งาน' end));
  end if;
  return jsonb_build_object('code', v_code, 'kind', v_kind);
end $$;

-- ---------- 4) เตรียมอาหารพืช (Production) ----------
-- กติกาเดียวกับ lab_save_prep (0032): เลือกสูตร → ปริมาณสาร = สูตร × ลิตร (lab_recipe_scale) → เช็คลิสต์ครบ → สอบเทียบ pH → pH หลังปรับอยู่ในช่วงของสูตร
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
    return v_id;
  end if;
  update public.prod_media_preps set medium = v_medium, base = case when v_recalc then m.base else old_row.base end, ingredients = v_ings,
         prepared_on = v_on, backdated = v_back, volume_l = v_vol, bottle_size = v_size, fill_ml = v_fill, bottles = v_n, ph = v_ph,
         ph_before = v_ph0, ph_agent = v_agent, ph_meter_ok = v_meter, checklist_ok = v_check,
         ph_min = m.ph_min, ph_max = m.ph_max, preparer = v_by, note = v_note, updated_at = now()
   where prep_id = p_prep_id;
  perform public.prod_log(p_email, 'แก้ไขการเตรียมอาหารพืช', p_prep_id, jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_prep_id;
end $$;

-- ---------- 5) สูตรดิน ----------
-- ส่วนประกอบ: [{name, amount, unit, material}] — material = รหัสวัสดุปลูกในสต็อก (ไม่บังคับ)
create or replace function public.prod_soil_components(p_bu text, p_comp jsonb)
returns jsonb language plpgsql stable set search_path = '' as $$
declare e jsonb; v_out jsonb := '[]'::jsonb; v_amt numeric; v_mat text; v_names text[] := '{}'; v_key text;
begin
  if p_comp is null or jsonb_typeof(p_comp) <> 'array' or jsonb_array_length(p_comp) = 0 then raise exception 'กรุณาใส่ส่วนประกอบอย่างน้อย 1 รายการ'; end if;
  if jsonb_array_length(p_comp) > 30 then raise exception 'ส่วนประกอบได้ไม่เกิน 30 รายการ'; end if;
  for e in select x from jsonb_array_elements(p_comp) x loop
    if nullif(btrim(e->>'name'), '') is null then raise exception 'ส่วนประกอบทุกแถวต้องมีชื่อ'; end if;
    if length(e->>'name') > 100 or length(coalesce(e->>'unit', '')) > 30 then raise exception 'ข้อความยาวเกินไป'; end if;
    begin v_amt := nullif(e->>'amount', '')::numeric; exception when others then raise exception 'ปริมาณของ "%" ไม่ถูกต้อง', btrim(e->>'name'); end;
    if v_amt is null or v_amt <= 0 then raise exception 'ปริมาณของ "%" ต้องมากกว่า 0', btrim(e->>'name'); end if;
    if nullif(btrim(e->>'unit'), '') is null then raise exception 'กรุณาระบุหน่วยของ "%"', btrim(e->>'name'); end if;
    v_key := lower(regexp_replace(btrim(e->>'name'), '\s+', ' ', 'g'));
    if v_key = any(v_names) then raise exception 'ส่วนประกอบ "%" ซ้ำ', btrim(e->>'name'); end if;
    v_names := v_names || v_key;
    v_mat := nullif(upper(btrim(e->>'material')), '');
    if v_mat is not null and not exists (select 1 from public.prod_materials where bu = p_bu and code = v_mat and kind = 'material') then
      raise exception 'ไม่พบวัสดุปลูกรหัส %', v_mat;
    end if;
    v_out := v_out || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('name', btrim(e->>'name'), 'amount', v_amt, 'unit', btrim(e->>'unit'), 'material', v_mat)));
  end loop;
  return v_out;
end $$;

create or replace function public.prod_save_soil_recipe(p_bu text, p_old_code text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text; v_who text; v_code text; v_name text := nullif(btrim(p_data->>'name'), '');
  v_yq numeric; v_yu text := nullif(btrim(p_data->>'yield_unit'), ''); v_comp jsonb; v_note text := nullif(btrim(p_data->>'note'), '');
  v_active boolean := coalesce(p_data->>'active', 'true') <> 'false'; old_row public.prod_soil_recipes;
begin
  if not public.has_perm('prod_soil_recipe', p_bu) then raise exception 'ไม่มีสิทธิ์ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)'; end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email) into v_email, v_who
    from auth.users u left join public.profiles p on p.user_id = u.id where u.id = auth.uid();
  begin v_yq := nullif(p_data->>'yield_qty', '')::numeric; exception when others then raise exception 'ปริมาณที่ได้ไม่ถูกต้อง'; end;
  if v_name is null then raise exception 'กรุณาระบุชื่อสูตรดิน'; end if;
  if length(v_name) > 100 or length(coalesce(v_note, '')) > 500 or length(coalesce(v_yu, '')) > 30 then raise exception 'ข้อความยาวเกินไป'; end if;
  if v_yq is null or v_yq <= 0 then raise exception 'ปริมาณที่ได้ต่อสูตรต้องมากกว่า 0'; end if;
  if v_yu is null then raise exception 'กรุณาระบุหน่วยของปริมาณที่ได้'; end if;
  v_comp := public.prod_soil_components(p_bu, p_data->'components');
  perform pg_advisory_xact_lock(hashtext('prod_soil_recipe'));
  if exists (select 1 from public.prod_soil_recipes where bu = p_bu and lower(name) = lower(v_name) and code is distinct from p_old_code) then
    raise exception 'มีสูตรชื่อ "%" แล้ว', v_name;
  end if;
  if p_old_code is null then
    select 'S' || (coalesce(max(substring(code from '^S(\d+)$')::int), 0) + 1) into v_code from public.prod_soil_recipes where bu = p_bu;
    insert into public.prod_soil_recipes (bu, code, name, yield_qty, yield_unit, components, note, active, created_by)
    values (p_bu, v_code, v_name, v_yq, v_yu, v_comp, v_note, true, v_who);
    perform public.prod_log(v_email, 'ตั้งสูตรดิน', v_code, format('%s · ได้ %s %s · %s ส่วนประกอบ', v_name, v_yq, v_yu, jsonb_array_length(v_comp)));
    return v_code;
  end if;
  select * into old_row from public.prod_soil_recipes where bu = p_bu and code = p_old_code for update;
  if old_row.code is null then raise exception 'ไม่พบสูตรดิน %', p_old_code; end if;
  update public.prod_soil_recipes set name = v_name, yield_qty = v_yq, yield_unit = v_yu, components = v_comp, note = v_note, active = v_active,
         updated_at = now(), updated_by = v_who where bu = p_bu and code = p_old_code;
  perform public.prod_log(v_email, 'แก้ไขสูตรดิน', p_old_code, jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_old_code;
end $$;

create or replace function public.prod_delete_soil_recipe(p_bu text, p_code text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; old_row public.prod_soil_recipes; v_n int;
begin
  if not public.has_perm('prod_soil_recipe', p_bu) then raise exception 'ไม่มีสิทธิ์ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'กรุณาระบุเหตุผลที่ลบ'; end if;
  if length(p_reason) > 500 then raise exception 'เหตุผลยาวเกินไป'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  perform pg_advisory_xact_lock(hashtext('prod_soil_recipe'));
  select * into old_row from public.prod_soil_recipes where bu = p_bu and code = p_code for update;
  if old_row.code is null then raise exception 'ไม่พบสูตรดิน %', p_code; end if;
  select count(*) into v_n from public.prod_soil_preps where bu = p_bu and recipe = p_code;
  if v_n > 0 then raise exception 'สูตร % ถูกใช้เตรียมวัสดุปลูกแล้ว % ครั้ง — ลบไม่ได้ ให้ปิดใช้งานแทน', p_code, v_n; end if;
  delete from public.prod_soil_recipes where bu = p_bu and code = p_code;
  perform public.prod_log(v_email, 'ลบสูตรดิน', p_code, jsonb_build_object('reason', btrim(p_reason), 'recipe', to_jsonb(old_row))::text);
end $$;

-- ---------- 6) เตรียมวัสดุปลูก ----------
-- ปริมาณที่ใช้ = ส่วนประกอบของสูตร × (ปริมาณที่เตรียม ÷ ปริมาณที่ได้ต่อสูตร) — แก้ไขโดยไม่เปลี่ยนสูตร/ปริมาณ = คงปริมาณเดิม
create or replace function public.prod_save_soil_prep(p_email text, p_bu text, p_prep_no text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_who text := public.prod_resolve_email(p_email, p_bu);
  v_recipe text := nullif(upper(btrim(p_data->>'recipe')), ''); v_on date; v_qty numeric;
  v_by text := nullif(btrim(p_data->>'preparer'), ''); v_note text := nullif(btrim(p_data->>'note'), '');
  v_check boolean := coalesce(p_data->>'checklist_ok', 'false') = 'true';
  r public.prod_soil_recipes; old_row public.prod_soil_preps; v_comp jsonb; v_recalc boolean; v_back boolean; v_no text;
begin
  if v_who is null then raise exception 'ไม่มีสิทธิ์กรอกข้อมูล Production'; end if;
  begin
    v_on := nullif(p_data->>'prepared_on', '')::date; v_qty := nullif(p_data->>'qty', '')::numeric;
  exception when others then raise exception 'ข้อมูลตัวเลข/วันที่ไม่ถูกต้อง'; end;
  if v_recipe is null then raise exception 'กรุณาเลือกสูตรดิน'; end if;
  v_back := public.prod_check_date(v_on, null, '');
  if v_qty is null or v_qty <= 0 or v_qty > 1000000 then raise exception 'ปริมาณที่เตรียมต้องมากกว่า 0'; end if;
  if length(coalesce(v_by, '')) > 100 or length(coalesce(v_note, '')) > 500 then raise exception 'ข้อความยาวเกินไป'; end if;
  v_by := coalesce(v_by, v_who);
  if p_prep_no is not null then
    perform pg_advisory_xact_lock(hashtext('prod_soil_prep:' || p_prep_no));
    select * into old_row from public.prod_soil_preps where prep_no = p_prep_no and bu = p_bu for update;
    if old_row.prep_no is null then raise exception 'ไม่พบรายการเตรียมวัสดุปลูก %', p_prep_no; end if;
  end if;
  select * into r from public.prod_soil_recipes where bu = p_bu and code = v_recipe;
  if r.code is null then raise exception 'ไม่พบสูตรดิน %', v_recipe; end if;
  if r.active is false and v_recipe is distinct from old_row.recipe then raise exception 'สูตร % ปิดใช้งานแล้ว', v_recipe; end if;
  v_recalc := p_prep_no is null or v_recipe <> old_row.recipe or v_qty <> old_row.qty;
  if v_recalc then
    if not v_check then raise exception 'กรุณาติ๊กเช็คลิสต์ส่วนประกอบให้ครบทุกรายการ'; end if;
    select coalesce(jsonb_agg(e || jsonb_build_object('amount', round((e->>'amount')::numeric * v_qty / r.yield_qty, 4)) order by o), '[]'::jsonb)
      into v_comp from jsonb_array_elements(r.components) with ordinality t(e, o);
  else
    v_comp := old_row.components; v_check := coalesce(old_row.checklist_ok, v_check);
  end if;
  if p_prep_no is null then
    v_no := public.prod_next_no('SP', v_on, 'prod_soil_preps', 'prep_no');
    insert into public.prod_soil_preps (prep_no, bu, recipe, recipe_name, prepared_on, backdated, qty, unit, components, checklist_ok, preparer, recorder, note)
    values (v_no, p_bu, r.code, r.name, v_on, v_back, v_qty, r.yield_unit, v_comp, v_check, v_by, v_who, v_note);
    perform public.prod_log(p_email, 'บันทึกการเตรียมวัสดุปลูก', v_no,
      format('%s %s · %s %s · %s%s', r.code, r.name, v_qty, r.yield_unit, to_char(v_on, 'DD/MM/YYYY'), case when v_back then ' · บันทึกย้อนหลัง' else '' end));
    return v_no;
  end if;
  update public.prod_soil_preps set recipe = r.code, recipe_name = case when v_recalc then r.name else old_row.recipe_name end,
         prepared_on = v_on, backdated = v_back, qty = v_qty, unit = case when v_recalc then r.yield_unit else old_row.unit end,
         components = v_comp, checklist_ok = v_check, preparer = v_by, note = v_note, updated_at = now()
   where prep_no = p_prep_no;
  perform public.prod_log(p_email, 'แก้ไขการเตรียมวัสดุปลูก', p_prep_no, jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_prep_no;
end $$;

-- ---------- 7) prod_whoami คืน can_soil_recipe ----------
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
                            'can_soil_recipe', public.has_perm('prod_soil_recipe', p_bu));
end $$;

-- ---------- 8) GRANT ----------
do $$ declare f text; begin
  foreach f in array array[
    'prod_save_material(text,text,text,text,text,text,numeric,numeric,boolean,text,text)',
    'prod_save_media_prep(text,text,text,jsonb)', 'prod_soil_components(text,jsonb)',
    'prod_save_soil_recipe(text,text,jsonb)', 'prod_delete_soil_recipe(text,text,text)',
    'prod_save_soil_prep(text,text,text,jsonb)', 'prod_whoami(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'prod_save_material(text,text,text,text,text,text,numeric,numeric,boolean,text,text)',
    'prod_save_media_prep(text,text,text,jsonb)',
    'prod_save_soil_recipe(text,text,jsonb)', 'prod_delete_soil_recipe(text,text,text)',
    'prod_save_soil_prep(text,text,text,jsonb)', 'prod_whoami(text)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
