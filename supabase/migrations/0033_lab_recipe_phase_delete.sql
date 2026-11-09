-- 0033_lab_recipe_phase_delete.sql — ต่อจาก 0032 (ผู้ใช้สั่ง 2026-11-09 พร้อมไฟล์ "Bamboo_tissue_culture_reports - Medium.csv")
-- (1) rnd_media.phase = ช่วงของกระบวนการที่ใช้สูตร (Initiation / Multiplication / Callus / Rooting) — สูตรใหม่ต้องระบุ
-- (2) รหัสสูตรตามไฟล์ของ LAB (M1, M2, …, M61) — สูตรใหม่ได้เลขถัดจากเลขที่มากที่สุด แบบไม่เติม 0 (M62, M63, …)
-- (3) วุ้น (Agar/Gellan gum) เป็น ingredient kind 'gel' และระบุเป็นช่วงได้ (amount = ต่ำสุด, amount_max = สูงสุด) เช่น Agar 6.5–7.0 g/L
-- (4) ลบสูตรได้เฉพาะผู้มีสิทธิ์ตั้งสูตร (lab_recipe) — ต้องระบุเหตุผล, ลบได้เฉพาะสูตรที่ยังไม่ถูกเตรียม/ใช้กับ Lot (ไม่งั้นให้ปิดใช้งาน)
--     admin_delete_medium (0026, ผู้มีสิทธิ์จัดการผู้ใช้) ถอนสิทธิ์ — ไม่ลบฟังก์ชัน
-- ข้อมูลรหัส/pH/Type/หมายเหตุของสูตรเดิม: supabase/seed/lab_media_codes_seed.sql (generate จาก seed/tools/gen_media_codes.py)
-- กฎ GRANT (CLAUDE.md): revoke all from public, anon, authenticated ก่อน แล้ว grant เฉพาะที่ต้องใช้ — รันซ้ำได้

alter table public.rnd_media add column if not exists phase text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'rnd_media_phase_check') then
    alter table public.rnd_media add constraint rnd_media_phase_check
      check (phase is null or phase in ('Initiation', 'Multiplication', 'Callus', 'Rooting'));
  end if;
end $$;

-- ส่วนประกอบต่อลิตร × ลิตร → ปริมาณที่ต้องใส่ (amount_max = ปลายบนของช่วง ถ้ามี)
create or replace function public.lab_recipe_scale(p_ings jsonb, p_vol numeric)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', coalesce(nullif(e->>'kind', ''), 'other'), 'name', e->>'name',
           'amount', round((e->>'amount')::numeric * p_vol * case e->>'unit' when '%' then 10 else 1 end, 6),
           'amount_max', round(nullif(e->>'amount_max', '')::numeric * p_vol * case e->>'unit' when '%' then 10 else 1 end, 6),
           'unit', case e->>'unit' when 'mg/L' then 'mg' when 'mL/L' then 'mL' else 'g' end)) order by o), '[]'::jsonb)
    from jsonb_array_elements(coalesce(p_ings, '[]'::jsonb)) with ordinality t(e, o)
   where e->>'unit' in ('mg/L', 'g/L', 'mL/L', '%') and (e->>'amount') ~ '^[0-9]*\.?[0-9]+$'
$$;
revoke all on function public.lab_recipe_scale(jsonb, numeric) from public, anon, authenticated;

-- ---------- ตั้ง/แก้สูตร ----------
-- p_data = {name, phase, base, ingredients:[{kind,name,amount,amount_max?,unit: mg/L|g/L|mL/L}], ph, ph_min, ph_max, fill_ml, note, active}
create or replace function public.lab_save_recipe(p_bu text, p_old_name text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text; v_who text;
  v_name text := nullif(btrim(p_data->>'name'), '');
  v_phase text := nullif(btrim(p_data->>'phase'), '');
  v_base text := nullif(btrim(p_data->>'base'), '');
  v_ings jsonb := coalesce(p_data->'ingredients', '[]'::jsonb);
  v_note text := nullif(btrim(p_data->>'note'), '');
  v_active boolean := coalesce(p_data->>'active', 'true') <> 'false';
  v_ph numeric; v_min numeric; v_max numeric; v_fill numeric; v_amax numeric;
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
  if v_phase is null or v_phase not in ('Initiation', 'Multiplication', 'Callus', 'Rooting') then
    raise exception 'กรุณาเลือกช่วงที่ใช้สูตร (Type)';
  end if;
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
    v_amax := null;
    if nullif(e->>'amount_max', '') is not null then
      if (e->>'amount_max') !~ '^[0-9]*\.?[0-9]+$' or (e->>'amount_max')::numeric < (e->>'amount')::numeric then
        raise exception using message = format('ปริมาณสูงสุดของ %s ต้องไม่น้อยกว่าปริมาณต่ำสุด', btrim(e->>'name'));
      end if;
      v_amax := nullif((e->>'amount_max')::numeric, (e->>'amount')::numeric);
    end if;
    if coalesce(e->>'unit', '') not in ('mg/L', 'g/L', 'mL/L') then
      raise exception using message = format('หน่วยของ %s ต้องเป็น mg/L, g/L หรือ mL/L', btrim(e->>'name'));
    end if;
    if coalesce(e->>'kind', 'other') not in ('pgr', 'carbon', 'gel', 'vitamin', 'other') then raise exception 'ประเภทสารไม่ถูกต้อง'; end if;
    v_clean := v_clean || jsonb_strip_nulls(jsonb_build_object('kind', coalesce(e->>'kind', 'other'), 'name', btrim(e->>'name'),
                                            'amount', (e->>'amount')::numeric, 'amount_max', v_amax, 'unit', e->>'unit'));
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
  select coalesce(x.code || ' ', '') || x.name into v_dup from public.rnd_media x
   where x.name is distinct from p_old_name and x.active is not false
     and public.lab_media_same(v_base, v_ings, x.base, x.ingredients)
   order by x.name limit 1;
  if v_dup is not null then raise exception using message = format('ส่วนผสมตรงกับสูตร "%s" ที่มีอยู่แล้ว', v_dup); end if;

  if p_old_name is null then
    select coalesce(max(substring(code from '^M(\d+)$')::int), 0) + 1 into v_seq
      from public.rnd_media where code ~ '^M\d+$';
    v_code := 'M' || v_seq;
    insert into public.rnd_media (name, code, phase, base, ingredients, ph, ph_min, ph_max, fill_ml, note, active, source,
                                  created_at, created_by, updated_at, updated_by)
    values (v_name, v_code, v_phase, v_base, v_ings, v_ph, v_min, v_max, v_fill, v_note, v_active, 'recipe',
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
  update public.rnd_media set code = old_row.code, phase = v_phase, base = v_base, ingredients = v_ings, ph = v_ph, ph_min = v_min, ph_max = v_max,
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

-- ---------- ลบสูตร (ผู้มีสิทธิ์ตั้งสูตรเท่านั้น) ----------
create or replace function public.lab_delete_recipe(p_bu text, p_name text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; v_reason text := nullif(btrim(p_reason), ''); m public.rnd_media;
begin
  if p_bu is null or not public.has_perm('lab_recipe', p_bu) then
    raise exception 'บัญชีนี้ไม่มีสิทธิ์ลบสูตรอาหาร' using errcode = '42501';
  end if;
  if v_reason is null then raise exception 'กรุณาระบุเหตุผลที่ลบสูตร'; end if;
  if length(v_reason) > 500 then raise exception 'เหตุผลยาวเกิน 500 ตัวอักษร'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  perform pg_advisory_xact_lock(hashtext('rnd_media_recipe'));
  select * into m from public.rnd_media where name = p_name for update;
  if m.name is null then raise exception using message = format('ไม่พบสูตร "%s"', p_name); end if;
  if exists (select 1 from public.rnd_media_preps where medium = p_name)
     or exists (select 1 from public.rnd_lots where start_medium = p_name)
     or exists (select 1 from public.rnd_moves where medium = p_name) then
    raise exception 'สูตรนี้ถูกเตรียม/ใช้กับ Lot แล้ว — ลบไม่ได้ ให้ปิดใช้งานแทน';
  end if;
  delete from public.rnd_media where name = p_name;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce(v_email, '-'), 'account', 'lab', 'ลบสูตรอาหาร', coalesce(m.code || ' ', '') || p_name,
          jsonb_build_object('reason', v_reason, 'before', to_jsonb(m))::text);
end $$;
revoke all on function public.lab_delete_recipe(text, text, text) from public, anon, authenticated;
grant execute on function public.lab_delete_recipe(text, text, text) to authenticated;

-- ลบสูตรผ่านสิทธิ์จัดการผู้ใช้ (0026) ไม่ใช้แล้ว
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'admin_delete_medium' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- ตรวจหลังรัน:
-- select has_function_privilege('anon','public.lab_delete_recipe(text,text,text)','execute'),           -- false
--        has_function_privilege('authenticated','public.lab_delete_recipe(text,text,text)','execute'),  -- true
--        has_function_privilege('authenticated','public.admin_delete_medium(text,text)','execute'),     -- false
--        has_function_privilege('authenticated','public.lab_save_recipe(text,text,jsonb)','execute');   -- true
