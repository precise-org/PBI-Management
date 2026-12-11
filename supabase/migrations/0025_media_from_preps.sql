-- 0025_media_from_preps.sql — การเตรียมอาหารบันทึกสารที่ใส่จริง และสูตรอาหารเกิดจากการเตรียม (ผู้ใช้สั่ง 2026-10-20)
-- (1) แต่ละครั้งที่เตรียมเก็บสูตรพื้นฐาน + สารที่ใส่จริง [{kind, name, amount, unit: mg|g|mL}] ตามปริมาตรที่เตรียม
-- (2) สูตรอาหาร (rnd_media) แก้ไขจากหน้าเว็บไม่ได้แล้ว — สร้างอัตโนมัติจากการเตรียมที่ตั้งชื่อสูตรใหม่ (source = 'prep')
--     ส่วนประกอบของสูตร = ความเข้มข้นต่อลิตร (ปริมาณที่ใส่ ÷ ลิตรที่เตรียม) ไม่รวมน้ำตาล/วุ้น
-- (3) "ส่วนผสมต่าง = สูตรใหม่" (ผู้ใช้เลือก): เตรียมสูตรเดิมแต่สูตรพื้นฐาน/สาร/ความเข้มข้นต่างจากสูตร (เกิน 1%) → ต้องตั้งเป็นสูตรใหม่
--     ตั้งชื่อสูตรใหม่ที่ส่วนผสมตรงกับสูตรที่มีอยู่แล้ว → ต้องเลือกสูตรนั้นแทน (กันสูตรซ้ำ) — น้ำตาล/วุ้นไม่นับเป็นตัวตนของสูตร
-- (4) สูตรที่เกิดจากการเตรียมและไม่มีใครใช้แล้ว (ไม่มีการเตรียม/Lot/การย้ายขั้นอ้างถึง) ถูกลบเอง — สูตรเดิม (source null) ไม่ลบ
-- รันซ้ำได้

alter table public.rnd_media_preps add column if not exists base        text;
alter table public.rnd_media_preps add column if not exists ingredients jsonb not null default '[]'::jsonb;
alter table public.rnd_media       add column if not exists source      text;

-- ---------- ภายใน: เทียบส่วนผสม ----------
-- ส่วนประกอบต่อลิตร → (ชื่อสาร, มิติ g|mL, ค่า) ไม่รวมน้ำตาล/วุ้น
create or replace function public.lab_media_norm(p_ings jsonb)
returns table (k text, dim text, v numeric) language sql immutable set search_path = '' as $$
  select lower(regexp_replace(e->>'name', '\s+', '', 'g')),
         case e->>'unit' when 'mL/L' then 'mL' else 'g' end,
         sum((e->>'amount')::numeric * case e->>'unit' when 'mg/L' then 0.001 when '%' then 10 else 1 end)
    from jsonb_array_elements(coalesce(p_ings, '[]'::jsonb)) e
   where coalesce(e->>'kind', 'other') not in ('carbon', 'gel')
     and e->>'unit' in ('mg/L', 'g/L', 'mL/L', '%') and (e->>'amount') ~ '^[0-9.]+$'
   group by 1, 2
$$;
create or replace function public.lab_media_same(a_base text, a jsonb, b_base text, b jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select lower(regexp_replace(coalesce(a_base, ''), '\s+', '', 'g')) = lower(regexp_replace(coalesce(b_base, ''), '\s+', '', 'g'))
     and not exists (
       select 1 from public.lab_media_norm(a) x full join public.lab_media_norm(b) y on x.k = y.k and x.dim = y.dim
        where x.k is null or y.k is null or abs(x.v - y.v) > 0.01 * greatest(abs(x.v), abs(y.v)) + 1e-9)
$$;
-- สารที่ใส่จริง ÷ ลิตร → ความเข้มข้นต่อลิตร (หน่วย mg/L, g/L, mL/L)
create or replace function public.lab_prep_comp(p_ings jsonb, p_vol numeric)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', coalesce(nullif(e->>'kind', ''), 'other'), 'name', btrim(e->>'name'),
           'amount', round((e->>'amount')::numeric / p_vol, 6), 'unit', (e->>'unit') || '/L') order by o), '[]'::jsonb)
    from jsonb_array_elements(coalesce(p_ings, '[]'::jsonb)) with ordinality t(e, o)
$$;
-- สูตรที่เกิดจากการเตรียมและไม่มีอะไรอ้างถึงแล้ว → ลบ
create or replace function public.lab_media_drop_orphan(p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rnd_media m
   where m.name = p_name and m.source = 'prep'
     and not exists (select 1 from public.rnd_media_preps p where p.medium = m.name)
     and not exists (select 1 from public.rnd_lots l where l.start_medium = m.name)
     and not exists (select 1 from public.rnd_moves v where v.medium = m.name);
end $$;
revoke all on function public.lab_media_norm(jsonb) from public, anon, authenticated;
revoke all on function public.lab_media_same(text, jsonb, text, jsonb) from public, anon, authenticated;
revoke all on function public.lab_prep_comp(jsonb, numeric) from public, anon, authenticated;
revoke all on function public.lab_media_drop_orphan(text) from public, anon, authenticated;

-- ---------- บันทึก/แก้ไขการเตรียมอาหาร ----------
-- p_data = {medium, new_medium, code, base, ingredients:[{kind,name,amount,unit}], prepared_on, volume_l, bottle_size,
--           fill_ml, bottles, ph, preparer, note}
-- new_medium = true → medium คือชื่อสูตรใหม่ (สร้างจากส่วนผสมครั้งนี้) · false → ส่วนผสมต้องตรงกับสูตรที่เลือก
create or replace function public.lab_save_prep(p_email text, p_bu text, p_prep_id text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email)); v_who text := public.lab_resolve_email(p_email, p_bu);
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_medium text := nullif(btrim(p_data->>'medium'), '');
  v_new boolean := coalesce(p_data->>'new_medium', 'false') = 'true';
  v_code text := nullif(btrim(p_data->>'code'), '');
  v_base text := nullif(btrim(p_data->>'base'), '');
  v_ings jsonb := coalesce(p_data->'ingredients', '[]'::jsonb);
  v_on date; v_vol numeric; v_fill numeric; v_n numeric; v_ph numeric;
  v_size text := nullif(btrim(p_data->>'bottle_size'), '');
  v_by text := nullif(btrim(p_data->>'preparer'), '');
  v_note text := nullif(btrim(p_data->>'note'), '');
  old_row public.rnd_media_preps; m public.rnd_media; v_used numeric; v_first date; v_seq int; v_id text;
  v_comp jsonb; v_recipe jsonb; v_dup text; e jsonb; v_clean jsonb := '[]'::jsonb;
begin
  if v_who is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  begin
    v_on   := nullif(p_data->>'prepared_on', '')::date;
    v_vol  := nullif(p_data->>'volume_l', '')::numeric;
    v_fill := nullif(p_data->>'fill_ml', '')::numeric;
    v_n    := nullif(p_data->>'bottles', '')::numeric;
    v_ph   := nullif(p_data->>'ph', '')::numeric;
  exception when others then
    raise exception 'ข้อมูลตัวเลข/วันที่ไม่ถูกต้อง';
  end;
  if v_medium is null then raise exception 'กรุณาเลือกหรือตั้งชื่อสูตรอาหาร'; end if;
  if length(v_medium) > 160 or length(coalesce(v_code, '')) > 20 or length(coalesce(v_base, '')) > 40 then raise exception 'ชื่อสูตร/รหัส/สูตรพื้นฐานยาวเกินไป'; end if;
  if v_on is null then raise exception 'กรุณาระบุวันที่เตรียม'; end if;
  if v_on > v_today then raise exception 'วันที่เตรียมต้องไม่เกินวันนี้'; end if;
  if v_vol is null or v_vol <= 0 or v_vol > 10000 then raise exception 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร'; end if;
  if v_size is null or v_size not in ('4 oz', '8 oz', '12 oz') then raise exception 'กรุณาเลือกขนาดขวด'; end if;
  if v_fill is not null and (v_fill <= 0 or v_fill > 2000) then raise exception 'ปริมาตรต่อขวดไม่ถูกต้อง'; end if;
  if v_n is null or v_n <= 0 or v_n <> trunc(v_n) or v_n > 1000000 then raise exception 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0'; end if;
  if v_ph is not null and (v_ph < 0 or v_ph > 14) then raise exception 'ค่า pH ต้องอยู่ระหว่าง 0–14'; end if;
  if length(coalesce(v_by, '')) > 100 or length(coalesce(v_note, '')) > 500 then raise exception 'ข้อความยาวเกินไป'; end if;
  v_by := coalesce(v_by, v_who);

  -- สารที่ใส่จริง
  if jsonb_typeof(v_ings) <> 'array' or jsonb_array_length(v_ings) > 30 then raise exception 'รายการสารไม่ถูกต้อง (สูงสุด 30 รายการ)'; end if;
  for e in select * from jsonb_array_elements(v_ings) loop
    if nullif(btrim(e->>'name'), '') is null or length(btrim(e->>'name')) > 80 then raise exception 'กรุณาระบุชื่อสารให้ครบทุกแถว'; end if;
    if coalesce(e->>'amount', '') !~ '^[0-9]*\.?[0-9]+$' or (e->>'amount')::numeric <= 0 then
      raise exception 'ปริมาณของ % ต้องเป็นตัวเลขมากกว่า 0', btrim(e->>'name');
    end if;
    if coalesce(e->>'unit', '') not in ('mg', 'g', 'mL') then raise exception 'หน่วยของ % ต้องเป็น mg, g หรือ mL', btrim(e->>'name'); end if;
    if coalesce(e->>'kind', 'other') not in ('pgr', 'carbon', 'gel', 'vitamin', 'other') then raise exception 'ประเภทสารไม่ถูกต้อง'; end if;
    v_clean := v_clean || jsonb_build_object('kind', coalesce(e->>'kind', 'other'), 'name', btrim(e->>'name'),
                                            'amount', (e->>'amount')::numeric, 'unit', e->>'unit');
  end loop;
  v_ings := v_clean;
  if v_base is null and jsonb_array_length(v_ings) = 0 then raise exception 'กรุณาระบุสูตรพื้นฐานหรือสารที่ใส่'; end if;
  v_comp := public.lab_prep_comp(v_ings, v_vol);
  select coalesce(jsonb_agg(x), '[]'::jsonb) into v_recipe
    from jsonb_array_elements(v_comp) x where x->>'kind' not in ('carbon', 'gel');

  if p_prep_id is not null then
    perform pg_advisory_xact_lock(hashtext('rnd_prep:' || p_prep_id));
    select * into old_row from public.rnd_media_preps where prep_id = p_prep_id for update;
    if old_row.prep_id is null then raise exception 'ไม่พบรายการเตรียมอาหาร %', p_prep_id; end if;
  end if;

  -- สูตร
  perform pg_advisory_xact_lock(hashtext('rnd_media_from_prep'));
  if v_new then
    if exists (select 1 from public.rnd_media where name = v_medium) then
      raise exception 'มีสูตรชื่อ "%" อยู่แล้ว — เลือกจากรายการ หรือตั้งชื่ออื่น', v_medium;
    end if;
    if v_code is not null and exists (select 1 from public.rnd_media where lower(code) = lower(v_code)) then
      raise exception 'รหัสสูตร % มีอยู่แล้ว', v_code;
    end if;
    select name into v_dup from public.rnd_media x
     where public.lab_media_same(v_base, v_recipe, x.base, x.ingredients)
       and not coalesce(x.name = old_row.medium and x.source = 'prep'
                and not exists (select 1 from public.rnd_media_preps p where p.medium = x.name and p.prep_id <> p_prep_id), false)
     order by x.name limit 1;
    if v_dup is not null then raise exception 'ส่วนผสมตรงกับสูตร "%" ที่มีอยู่แล้ว — เลือกสูตรนั้นแทน', v_dup; end if;
    insert into public.rnd_media (name, code, base, ingredients, ph, fill_ml, active, source, updated_at, updated_by)
    values (v_medium, v_code, v_base, v_recipe, v_ph, v_fill, true, 'prep', now(), v_who);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (v_email, 'lab_email', 'lab', 'สร้างสูตรอาหาร (จากการเตรียม)', v_medium,
            jsonb_build_object('base', v_base, 'ingredients', v_recipe)::text);
  else
    select * into m from public.rnd_media where name = v_medium;
    if m.name is null then raise exception 'ไม่พบสูตร "%"', v_medium; end if;
    if not public.lab_media_same(v_base, v_recipe, m.base, m.ingredients) then
      -- สูตรที่เกิดจากการเตรียมครั้งนี้เอง และยังไม่มีอะไรอื่นใช้ → แก้ส่วนผสมของสูตรตามได้ (แก้ตัวเลขที่พิมพ์ผิด)
      if p_prep_id is not null and old_row.medium = m.name and m.source = 'prep'
         and not exists (select 1 from public.rnd_media_preps p where p.medium = m.name and p.prep_id <> p_prep_id)
         and not exists (select 1 from public.rnd_lots l where l.start_medium = m.name)
         and not exists (select 1 from public.rnd_moves v where v.medium = m.name) then
        update public.rnd_media set base = v_base, ingredients = v_recipe, updated_at = now(), updated_by = v_who where name = m.name;
      else
        raise exception 'ส่วนผสมไม่ตรงกับสูตร "%" — ต้องบันทึกเป็นสูตรใหม่', v_medium;
      end if;
    end if;
  end if;

  if p_prep_id is null then
    perform pg_advisory_xact_lock(hashtext('rnd_prep_seq'));
    select coalesce(max(substring(prep_id from '-(\d+)$')::int), 0) + 1 into v_seq
      from public.rnd_media_preps where prep_id like 'MP-' || to_char(v_on, 'YYMM') || '-%';
    v_id := 'MP-' || to_char(v_on, 'YYMM') || '-' || lpad(v_seq::text, 3, '0');
    insert into public.rnd_media_preps (prep_id, bu, medium, base, ingredients, prepared_on, volume_l, bottle_size, fill_ml, bottles, ph,
                                        preparer, note, recorder, created_at, backdated)
    values (v_id, p_bu, v_medium, v_base, v_ings, v_on, v_vol, v_size, v_fill, v_n, v_ph, v_by, v_note, v_who, now(), v_on <> v_today);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (v_email, 'lab_email', 'lab', 'บันทึกการเตรียมอาหาร', v_id,
            format('%s · เตรียม %s · %s ลิตร · %s ขวด (%s)%s · สาร: %s', v_medium, to_char(v_on, 'DD/MM/YYYY'), v_vol, v_n, v_size,
                   case when v_on <> v_today then ' · บันทึกย้อนหลัง' else '' end,
                   coalesce(v_base || ', ', '') || coalesce((select string_agg(x->>'name' || ' ' || (x->>'amount') || ' ' || (x->>'unit'), ', ')
                                                             from jsonb_array_elements(v_ings) x), '—')));
    return v_id;
  end if;

  v_used := public.lab_prep_used(p_prep_id);
  if v_used > 0 then
    if v_medium <> old_row.medium or v_size <> old_row.bottle_size then
      raise exception 'อาหารครั้งนี้ถูกใช้ไปแล้ว % ขวด — เปลี่ยนสูตร/ขนาดขวดไม่ได้', v_used;
    end if;
    if v_n < v_used then raise exception 'อาหารครั้งนี้ถูกใช้ไปแล้ว % ขวด — จำนวนขวดต้องไม่น้อยกว่านี้', v_used; end if;
    select min(d) into v_first from (
      select moved_on d from public.rnd_moves where prep_id = p_prep_id
      union all select start_date from public.rnd_lots where start_prep_id = p_prep_id) x;
    if v_first is not null and v_on > v_first then
      raise exception 'มีการใช้อาหารครั้งนี้ตั้งแต่ % — วันที่เตรียมต้องไม่หลังจากนั้น', to_char(v_first, 'DD/MM/YYYY');
    end if;
  end if;
  update public.rnd_media_preps set medium = v_medium, base = v_base, ingredients = v_ings, prepared_on = v_on, volume_l = v_vol,
         bottle_size = v_size, fill_ml = v_fill, bottles = v_n, ph = v_ph, preparer = v_by, note = v_note, updated_at = now()
   where prep_id = p_prep_id;
  if old_row.medium <> v_medium then perform public.lab_media_drop_orphan(old_row.medium); end if;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'แก้ไขการเตรียมอาหาร', p_prep_id,
          jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_prep_id;
end $$;
revoke all on function public.lab_save_prep(text, text, text, jsonb) from public, anon;
grant execute on function public.lab_save_prep(text, text, text, jsonb) to authenticated;

-- ลบรายการเตรียมอาหาร (เฉพาะที่ยังไม่ถูกใช้) — สูตรที่เกิดจากรายการนี้และไม่มีอะไรใช้แล้วถูกลบด้วย
create or replace function public.lab_delete_prep(p_email text, p_bu text, p_prep_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(p_email)); v_who text := public.lab_resolve_email(p_email, p_bu); old_row public.rnd_media_preps;
begin
  if v_who is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  perform pg_advisory_xact_lock(hashtext('rnd_prep:' || p_prep_id));
  select * into old_row from public.rnd_media_preps where prep_id = p_prep_id for update;
  if old_row.prep_id is null then raise exception 'ไม่พบรายการเตรียมอาหาร %', p_prep_id; end if;
  if public.lab_prep_used(p_prep_id) > 0 then raise exception 'อาหารครั้งนี้ถูกใช้ไปแล้ว — ลบไม่ได้'; end if;
  delete from public.rnd_media_preps where prep_id = p_prep_id;
  perform public.lab_media_drop_orphan(old_row.medium);
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ลบการเตรียมอาหาร', p_prep_id, jsonb_build_object('before', to_jsonb(old_row))::text);
end $$;
revoke all on function public.lab_delete_prep(text, text, text) from public, anon;
grant execute on function public.lab_delete_prep(text, text, text) to authenticated;

-- สูตรอาหารแก้ไขจากหน้าเว็บไม่ได้แล้ว (หน้ารายการสูตร = ดูอย่างเดียว)
revoke all on function public.lab_save_medium(text, text, text, jsonb) from public, anon, authenticated;
