-- 0032_lab_recipe.sql — ตั้งสูตรอาหารโดยหัวหน้าห้องแล็ป + เช็คลิสต์และจุดควบคุม pH ตอนเตรียมอาหาร (ผู้ใช้สั่ง 2026-11-09)
-- (1) สิทธิ์ใหม่ lab_recipe "ตั้งสูตรอาหาร LAB" (ราย BU) — หน้า /lab/#recipes เข้าได้เฉพาะบัญชีที่ Role มีสิทธิ์นี้
-- (2) สูตรที่ตั้งใหม่ได้รหัส M001, M002, … อัตโนมัติ (เลขถัดจากรหัส M### ที่มากที่สุด) ชื่อสูตร/สาร/ปริมาณต่อลิตร/pH เป้าหมาย ผู้ตั้งกำหนด
--     สูตรที่มีการเตรียมหรือใช้กับ Lot แล้ว แก้ส่วนผสมไม่ได้ (ต้องตั้งเป็นสูตรใหม่) — แก้ชื่อ/pH/ปริมาตรต่อขวด/หมายเหตุ/เปิด-ปิดใช้งานได้
-- (3) ผู้เตรียมอาหารเลือกสูตรเท่านั้น (สร้างสูตรจากการเตรียมไม่ได้แล้ว) — ปริมาณสาร = ความเข้มข้นต่อลิตรของสูตร × ลิตรที่เตรียม (ฐานข้อมูลคำนวณ)
--     ต้องติ๊กเช็คลิสต์ครบทุกสาร, ยืนยันสอบเทียบเครื่องวัด pH, กรอก pH ที่วัดได้หลังปรับทุกครั้ง — อยู่นอกช่วง pH ของสูตร = บันทึกไม่ได้
-- สูตรเดิม 28 สูตรไม่ถูกแตะ (รหัส/pH เป้าหมายรอไฟล์จากผู้ใช้)
-- กฎ GRANT (CLAUDE.md): revoke all from public, anon, authenticated ก่อน แล้ว grant เฉพาะที่ต้องใช้ — รันซ้ำได้

-- ---------- 1) สิทธิ์ lab_recipe ----------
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
  check (perm in ('org_edit','process_edit','lab_entry','lab_recipe','prod_entry','plan_edit','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB'
    when 'lab_recipe' then 'ตั้งสูตรอาหาร LAB'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'plan_edit' then 'แก้แผนการผลิต / จัดการเจ้าหน้าที่'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ---------- 2) คอลัมน์ ----------
-- rnd_media.ph = pH เป้าหมาย, ph_min/ph_max = ช่วงที่ยอมรับ
alter table public.rnd_media add column if not exists ph_min numeric;
alter table public.rnd_media add column if not exists ph_max numeric;
alter table public.rnd_media add column if not exists created_at timestamptz;
alter table public.rnd_media add column if not exists created_by text;
-- rnd_media_preps.ph = pH ที่วัดได้หลังปรับ (ค่าสุดท้าย)
alter table public.rnd_media_preps add column if not exists ph_before   numeric;     -- pH ที่วัดได้ก่อนปรับ
alter table public.rnd_media_preps add column if not exists ph_agent    text;        -- none | NaOH | KOH | HCl
alter table public.rnd_media_preps add column if not exists ph_meter_ok boolean;     -- ยืนยันสอบเทียบเครื่องวัด pH แล้ว
alter table public.rnd_media_preps add column if not exists checklist_ok boolean;    -- ติ๊กเช็คลิสต์ครบทุกสาร
alter table public.rnd_media_preps add column if not exists ph_min numeric;          -- ช่วง pH ของสูตร ณ วันที่เตรียม (เก็บไว้เทียบย้อนหลัง)
alter table public.rnd_media_preps add column if not exists ph_max numeric;

-- ---------- 3) lab_whoami คืน can_recipe ----------
create or replace function public.lab_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); s public.lab_staff%rowtype; v_email text; v_name text; v_write boolean;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select * into s from public.lab_staff
   where user_id = v_uid and bu = p_bu and is_active and 'lab' = any(teams);
  if s.email is not null then
    return jsonb_build_object('email', s.email, 'name', s.name, 'position', s.position, 'teams', to_jsonb(s.teams),
                              'staff', true, 'bu', p_bu, 'can_write', true, 'is_admin', false, 'can_recipe', false);
  end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email),
         exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
    into v_email, v_name, v_write
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = v_uid
     and not exists (select 1 from public.lab_staff x where x.user_id = u.id);
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์เข้าหน้า LAB — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', null, 'staff', false, 'bu', p_bu,
                            'can_write', v_write, 'is_admin', public.has_perm('manage_users', '*'),
                            'can_recipe', public.has_perm('lab_recipe', p_bu));
end $$;
revoke all on function public.lab_whoami(text) from public, anon, authenticated;
grant execute on function public.lab_whoami(text) to authenticated;

-- ---------- 4) ตั้ง/แก้สูตรอาหาร ----------
-- p_old_name null = ตั้งสูตรใหม่ (ได้รหัส M### อัตโนมัติ)
-- p_data = {name, base, ingredients:[{kind,name,amount,unit: mg/L|g/L|mL/L}], ph, ph_min, ph_max, fill_ml, note, active}
create or replace function public.lab_save_recipe(p_bu text, p_old_name text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text; v_who text;
  v_name text := nullif(btrim(p_data->>'name'), '');
  v_base text := nullif(btrim(p_data->>'base'), '');
  v_ings jsonb := coalesce(p_data->'ingredients', '[]'::jsonb);
  v_note text := nullif(btrim(p_data->>'note'), '');
  v_active boolean := coalesce(p_data->>'active', 'true') <> 'false';
  v_ph numeric; v_min numeric; v_max numeric; v_fill numeric;
  e jsonb; v_clean jsonb := '[]'::jsonb; old_row public.rnd_media; v_used boolean; v_dup text; v_seq int; v_code text;
begin
  if p_bu is null or not public.has_perm('lab_recipe', p_bu) then
    raise exception 'บัญชีนี้ไม่มีสิทธิ์ตั้งสูตรอาหาร' using errcode = '42501';
  end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email) into v_email, v_who
    from auth.users u left join public.profiles p on p.user_id = u.id where u.id = auth.uid();
  begin
    v_ph   := nullif(p_data->>'ph', '')::numeric;
    v_min  := nullif(p_data->>'ph_min', '')::numeric;
    v_max  := nullif(p_data->>'ph_max', '')::numeric;
    v_fill := nullif(p_data->>'fill_ml', '')::numeric;
  exception when others then
    raise exception 'ข้อมูลตัวเลขไม่ถูกต้อง';
  end;
  if v_name is null then raise exception 'กรุณาตั้งชื่อสูตร'; end if;
  if length(v_name) > 160 or length(coalesce(v_base, '')) > 40 or length(coalesce(v_note, '')) > 500 then raise exception 'ข้อความยาวเกินไป'; end if;
  if v_min is null or v_max is null then raise exception 'กรุณาระบุช่วงค่า pH ที่ยอมรับ (ต่ำสุด–สูงสุด)'; end if;
  if v_min < 0 or v_max > 14 or v_min > v_max then raise exception 'ช่วงค่า pH ไม่ถูกต้อง (0–14 และต่ำสุดต้องไม่มากกว่าสูงสุด)'; end if;
  if v_ph is not null and (v_ph < v_min or v_ph > v_max) then raise exception 'pH เป้าหมายต้องอยู่ในช่วงที่ยอมรับ'; end if;
  if v_fill is not null and (v_fill <= 0 or v_fill > 2000) then raise exception 'ปริมาตรต่อขวดไม่ถูกต้อง'; end if;

  if jsonb_typeof(v_ings) <> 'array' or jsonb_array_length(v_ings) > 30 then raise exception 'รายการสารไม่ถูกต้อง (สูงสุด 30 รายการ)'; end if;
  for e in select * from jsonb_array_elements(v_ings) loop
    if nullif(btrim(e->>'name'), '') is null or length(btrim(e->>'name')) > 80 then raise exception 'กรุณาระบุชื่อสารให้ครบทุกแถว'; end if;
    if coalesce(e->>'amount', '') !~ '^[0-9]*\.?[0-9]+$' or (e->>'amount')::numeric <= 0 then
      raise exception using message = format('ปริมาณของ %s ต้องเป็นตัวเลขมากกว่า 0', btrim(e->>'name'));
    end if;
    if coalesce(e->>'unit', '') not in ('mg/L', 'g/L', 'mL/L') then
      raise exception using message = format('หน่วยของ %s ต้องเป็น mg/L, g/L หรือ mL/L', btrim(e->>'name'));
    end if;
    if coalesce(e->>'kind', 'other') not in ('pgr', 'carbon', 'gel', 'vitamin', 'other') then raise exception 'ประเภทสารไม่ถูกต้อง'; end if;
    v_clean := v_clean || jsonb_build_object('kind', coalesce(e->>'kind', 'other'), 'name', btrim(e->>'name'),
                                            'amount', (e->>'amount')::numeric, 'unit', e->>'unit');
  end loop;
  v_ings := v_clean;
  if v_base is null and jsonb_array_length(v_ings) = 0 then raise exception 'กรุณาระบุสูตรพื้นฐานหรือสารในสูตร'; end if;

  perform pg_advisory_xact_lock(hashtext('rnd_media_recipe'));
  if p_old_name is not null then
    select * into old_row from public.rnd_media where name = p_old_name for update;
    if old_row.name is null then raise exception using message = format('ไม่พบสูตร "%s"', p_old_name); end if;
  end if;
  if (p_old_name is null or v_name <> p_old_name) and exists (select 1 from public.rnd_media where name = v_name) then
    raise exception using message = format('มีสูตรชื่อ "%s" อยู่แล้ว', v_name);
  end if;
  -- ส่วนผสมซ้ำสูตรอื่นที่ยังใช้งาน (ไม่นับน้ำตาล/วุ้น) → ห้าม
  select x.name into v_dup from public.rnd_media x
   where x.name is distinct from p_old_name and x.active is not false
     and public.lab_media_same(v_base, v_ings, x.base, x.ingredients)
   order by x.name limit 1;
  if v_dup is not null then raise exception using message = format('ส่วนผสมตรงกับสูตร "%s" ที่มีอยู่แล้ว', v_dup); end if;

  if p_old_name is null then
    select coalesce(max(substring(code from '^M(\d+)$')::int), 0) + 1 into v_seq
      from public.rnd_media where code ~ '^M\d+$';
    v_code := 'M' || lpad(v_seq::text, 3, '0');
    insert into public.rnd_media (name, code, base, ingredients, ph, ph_min, ph_max, fill_ml, note, active, source,
                                  created_at, created_by, updated_at, updated_by)
    values (v_name, v_code, v_base, v_ings, v_ph, v_min, v_max, v_fill, v_note, v_active, 'recipe',
            now(), v_who, now(), v_who);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (coalesce(v_email, '-'), 'account', 'lab', 'ตั้งสูตรอาหาร', v_code || ' ' || v_name,
            jsonb_build_object('after', (select to_jsonb(m) from public.rnd_media m where m.name = v_name))::text);
    return v_code;
  end if;

  v_used := exists (select 1 from public.rnd_media_preps p where p.medium = p_old_name)
         or exists (select 1 from public.rnd_lots l where l.start_medium = p_old_name)
         or exists (select 1 from public.rnd_moves v where v.medium = p_old_name);
  if v_used and (coalesce(v_base, '') <> coalesce(old_row.base, '') or v_ings is distinct from old_row.ingredients) then
    raise exception 'สูตรนี้ถูกเตรียม/ใช้กับ Lot แล้ว — แก้ส่วนผสมไม่ได้ ให้ตั้งเป็นสูตรใหม่';
  end if;
  if v_name <> p_old_name then
    insert into public.rnd_media (name) values (v_name);
    update public.rnd_media_preps set medium = v_name where medium = p_old_name;
    update public.rnd_lots  set start_medium = v_name where start_medium = p_old_name;
    update public.rnd_moves set medium = v_name       where medium = p_old_name;
    delete from public.rnd_media where name = p_old_name;
  end if;
  update public.rnd_media set code = old_row.code, base = v_base, ingredients = v_ings, ph = v_ph, ph_min = v_min, ph_max = v_max,
         fill_ml = v_fill, note = v_note, active = v_active, source = old_row.source, batch_l = old_row.batch_l,
         fit_steps = old_row.fit_steps, fit_varieties = old_row.fit_varieties,
         created_at = old_row.created_at, created_by = old_row.created_by, updated_at = now(), updated_by = v_who
   where name = v_name;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce(v_email, '-'), 'account', 'lab', 'แก้ไขสูตรอาหาร', coalesce(old_row.code || ' ', '') || v_name,
          jsonb_build_object('before', to_jsonb(old_row), 'after', (select to_jsonb(m) from public.rnd_media m where m.name = v_name))::text);
  return coalesce(old_row.code, v_name);
end $$;
revoke all on function public.lab_save_recipe(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.lab_save_recipe(text, text, jsonb) to authenticated;

-- ---------- 5) ภายใน: ส่วนประกอบต่อลิตร × ลิตร → ปริมาณที่ต้องใส่ ----------
create or replace function public.lab_recipe_scale(p_ings jsonb, p_vol numeric)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', coalesce(nullif(e->>'kind', ''), 'other'), 'name', e->>'name',
           'amount', round((e->>'amount')::numeric * p_vol * case e->>'unit' when '%' then 10 else 1 end, 6),
           'unit', case e->>'unit' when 'mg/L' then 'mg' when 'mL/L' then 'mL' else 'g' end) order by o), '[]'::jsonb)
    from jsonb_array_elements(coalesce(p_ings, '[]'::jsonb)) with ordinality t(e, o)
   where e->>'unit' in ('mg/L', 'g/L', 'mL/L', '%') and (e->>'amount') ~ '^[0-9]*\.?[0-9]+$'
$$;
revoke all on function public.lab_recipe_scale(jsonb, numeric) from public, anon, authenticated;

-- ---------- 6) บันทึก/แก้ไขการเตรียมอาหาร (เลือกสูตรเท่านั้น) ----------
-- p_data = {medium, prepared_on, volume_l, bottle_size, fill_ml, bottles, checklist_ok, ph_meter_ok, ph_before, ph_agent, ph,
--           preparer, note}
create or replace function public.lab_save_prep(p_email text, p_bu text, p_prep_id text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email)); v_who text := public.lab_resolve_email(p_email, p_bu);
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_medium text := nullif(btrim(p_data->>'medium'), '');
  v_on date; v_vol numeric; v_fill numeric; v_n numeric; v_ph numeric; v_ph0 numeric;
  v_size text := nullif(btrim(p_data->>'bottle_size'), '');
  v_by text := nullif(btrim(p_data->>'preparer'), '');
  v_note text := nullif(btrim(p_data->>'note'), '');
  v_agent text := coalesce(nullif(btrim(p_data->>'ph_agent'), ''), 'none');
  v_check boolean := coalesce(p_data->>'checklist_ok', 'false') = 'true';
  v_meter boolean := coalesce(p_data->>'ph_meter_ok', 'false') = 'true';
  old_row public.rnd_media_preps; m public.rnd_media; v_used numeric; v_first date; v_seq int; v_id text;
  v_ings jsonb; v_recalc boolean;
begin
  if v_who is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  if coalesce(p_data->>'new_medium', 'false') = 'true' then
    raise exception 'สร้างสูตรจากการเตรียมไม่ได้แล้ว — สูตรใหม่ต้องให้หัวหน้าห้องแล็ปตั้งในหน้า "ตั้งสูตรอาหาร"';
  end if;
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
  if v_on is null then raise exception 'กรุณาระบุวันที่เตรียม'; end if;
  if v_on > v_today then raise exception 'วันที่เตรียมต้องไม่เกินวันนี้'; end if;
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
    perform pg_advisory_xact_lock(hashtext('rnd_prep:' || p_prep_id));
    select * into old_row from public.rnd_media_preps where prep_id = p_prep_id for update;
    if old_row.prep_id is null then raise exception using message = format('ไม่พบรายการเตรียมอาหาร %s', p_prep_id); end if;
  end if;

  select * into m from public.rnd_media where name = v_medium;
  if m.name is null then raise exception using message = format('ไม่พบสูตร "%s"', v_medium); end if;
  if m.active is false and v_medium is distinct from old_row.medium then
    raise exception using message = format('สูตร "%s" ปิดใช้งานแล้ว', v_medium);
  end if;
  if m.ph_min is not null and m.ph_max is not null and (v_ph < m.ph_min or v_ph > m.ph_max) then
    raise exception using message = format('pH ที่วัดได้ %s อยู่นอกช่วงของสูตร (%s–%s) — ปรับ pH ใหม่ก่อนบันทึก', v_ph, m.ph_min, m.ph_max);
  end if;

  -- ปริมาณสาร: คำนวณจากสูตร — แก้ไขรายการเดิมโดยไม่เปลี่ยนสูตร/ปริมาตร = คงปริมาณเดิม
  v_recalc := p_prep_id is null or v_medium <> old_row.medium or v_vol <> old_row.volume_l;
  if v_recalc then
    if not v_check then raise exception 'กรุณาติ๊กเช็คลิสต์สารให้ครบทุกรายการ'; end if;
    v_ings := public.lab_recipe_scale(m.ingredients, v_vol);
  else
    v_ings := old_row.ingredients;
    v_check := coalesce(old_row.checklist_ok, v_check);
  end if;

  if p_prep_id is null then
    perform pg_advisory_xact_lock(hashtext('rnd_prep_seq'));
    select coalesce(max(substring(prep_id from '-(\d+)$')::int), 0) + 1 into v_seq
      from public.rnd_media_preps where prep_id like 'MP-' || to_char(v_on, 'YYMM') || '-%';
    v_id := 'MP-' || to_char(v_on, 'YYMM') || '-' || lpad(v_seq::text, 3, '0');
    insert into public.rnd_media_preps (prep_id, bu, medium, base, ingredients, prepared_on, volume_l, bottle_size, fill_ml, bottles, ph,
                                        ph_before, ph_agent, ph_meter_ok, checklist_ok, ph_min, ph_max,
                                        preparer, note, recorder, created_at, backdated)
    values (v_id, p_bu, v_medium, m.base, v_ings, v_on, v_vol, v_size, v_fill, v_n, v_ph,
            v_ph0, v_agent, v_meter, v_check, m.ph_min, m.ph_max,
            v_by, v_note, v_who, now(), v_on <> v_today);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (v_email, 'lab_email', 'lab', 'บันทึกการเตรียมอาหาร', v_id,
            format('%s%s · เตรียม %s · %s ลิตร · %s ขวด (%s)%s · pH %s→%s (%s) · เช็คลิสต์ครบ',
                   coalesce(m.code || ' ', ''), v_medium, to_char(v_on, 'DD/MM/YYYY'), v_vol, v_n, v_size,
                   case when v_on <> v_today then ' · บันทึกย้อนหลัง' else '' end,
                   coalesce(v_ph0::text, '-'), v_ph, v_agent));
    return v_id;
  end if;

  v_used := public.lab_prep_used(p_prep_id);
  if v_used > 0 then
    if v_medium <> old_row.medium or v_size <> old_row.bottle_size then
      raise exception using message = format('อาหารครั้งนี้ถูกใช้ไปแล้ว %s ขวด — เปลี่ยนสูตร/ขนาดขวดไม่ได้', v_used);
    end if;
    if v_n < v_used then raise exception using message = format('อาหารครั้งนี้ถูกใช้ไปแล้ว %s ขวด — จำนวนขวดต้องไม่น้อยกว่านี้', v_used); end if;
    select min(d) into v_first from (
      select moved_on d from public.rnd_moves where prep_id = p_prep_id
      union all select start_date from public.rnd_lots where start_prep_id = p_prep_id) x;
    if v_first is not null and v_on > v_first then
      raise exception using message = format('มีการใช้อาหารครั้งนี้ตั้งแต่ %s — วันที่เตรียมต้องไม่หลังจากนั้น', to_char(v_first, 'DD/MM/YYYY'));
    end if;
  end if;
  update public.rnd_media_preps set medium = v_medium, base = case when v_recalc then m.base else old_row.base end, ingredients = v_ings,
         prepared_on = v_on, volume_l = v_vol, bottle_size = v_size, fill_ml = v_fill, bottles = v_n, ph = v_ph,
         ph_before = v_ph0, ph_agent = v_agent, ph_meter_ok = v_meter, checklist_ok = v_check,
         ph_min = m.ph_min, ph_max = m.ph_max, preparer = v_by, note = v_note, updated_at = now()
   where prep_id = p_prep_id;
  if old_row.medium <> v_medium then perform public.lab_media_drop_orphan(old_row.medium); end if;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'แก้ไขการเตรียมอาหาร', p_prep_id,
          jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_prep_id;
end $$;
revoke all on function public.lab_save_prep(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.lab_save_prep(text, text, text, jsonb) to authenticated;

-- ตรวจหลังรัน:
-- select has_function_privilege('anon','public.lab_save_recipe(text,text,jsonb)','execute'),          -- false
--        has_function_privilege('authenticated','public.lab_save_recipe(text,text,jsonb)','execute'), -- true
--        has_function_privilege('authenticated','public.lab_recipe_scale(jsonb,numeric)','execute'), -- false
--        has_function_privilege('anon','public.lab_save_prep(text,text,text,jsonb)','execute'),      -- false
--        has_function_privilege('authenticated','public.lab_save_prep(text,text,text,jsonb)','execute'); -- true
