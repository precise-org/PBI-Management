-- 0035_lab_varieties.sql — ทะเบียนสายพันธุ์ไผ่ (ผู้ใช้สั่ง 2026-11-10)
-- (1) แหล่งที่มา (TH/CN/…) เป็นข้อมูลของสายพันธุ์ ไม่ต้องกรอกตอนสร้าง Lot — rnd_varieties.origin (ตั้งต้นจากรหัส Lot ที่มีอยู่)
-- (2) เพิ่ม/แก้/ลบสายพันธุ์ได้เฉพาะผู้มีสิทธิ์ตั้งสูตรอาหาร (lab_recipe = หัวหน้าห้องแล็ป) — ผ่าน RPC เท่านั้น
--     ลบได้เฉพาะสายพันธุ์ที่ยังไม่มี Lot (ไม่งั้นปิดใช้งาน), เปลี่ยนรหัสไม่ได้ถ้ามี Lot แล้ว (รหัส Lot มีรหัสสายพันธุ์อยู่ในตัว)
-- (3) lab_create_lot ใช้แหล่งที่มาของสายพันธุ์ (p_source ส่ง null ได้ — ส่งมาก็ไม่ใช้ถ้าสายพันธุ์มีแหล่งที่มาแล้ว)
-- กฎ GRANT (CLAUDE.md): revoke all from public, anon, authenticated ก่อน แล้ว grant เฉพาะที่ต้องใช้ — รันซ้ำได้

alter table public.rnd_varieties add column if not exists origin text;
alter table public.rnd_varieties add column if not exists note text;
alter table public.rnd_varieties add column if not exists updated_at timestamptz;
alter table public.rnd_varieties add column if not exists updated_by text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'rnd_varieties_origin_check') then
    alter table public.rnd_varieties add constraint rnd_varieties_origin_check check (origin is null or origin ~ '^[A-Z]{2}$');
  end if;
end $$;
update public.rnd_varieties v set origin = x.o
  from (select variety_code, min(split_part(lot_id, '-', 2)) o from public.rnd_lots
         where split_part(lot_id, '-', 2) ~ '^[A-Z]{2}$' group by 1) x
 where x.variety_code = v.code and v.origin is null;

-- ---------- เพิ่ม/แก้สายพันธุ์ ----------
-- p_data = {code, sci_name, th_name, origin, note, active}
create or replace function public.lab_save_variety(p_bu text, p_old_code text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_code text := upper(nullif(btrim(p_data->>'code'), ''));
  v_sci text := nullif(btrim(p_data->>'sci_name'), '');
  v_th text := nullif(btrim(p_data->>'th_name'), '');
  v_origin text := upper(nullif(btrim(p_data->>'origin'), ''));
  v_note text := nullif(btrim(p_data->>'note'), '');
  v_active boolean := coalesce(p_data->>'active', 'true') <> 'false';
  old_row public.rnd_varieties; v_old text := nullif(btrim(p_old_code), '');
begin
  if p_bu is null or not public.has_perm('lab_recipe', p_bu) then
    raise exception 'บัญชีนี้ไม่มีสิทธิ์แก้ทะเบียนสายพันธุ์' using errcode = '42501';
  end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_code is null or v_code !~ '^[A-Z][A-Z0-9]{1,9}$' then
    raise exception 'รหัสสายพันธุ์ต้องเป็นตัวอักษรอังกฤษ/ตัวเลข 2–10 ตัว ขึ้นต้นด้วยตัวอักษร (เช่น DS62)';
  end if;
  if v_sci is null then raise exception 'กรุณาระบุชื่อวิทยาศาสตร์'; end if;
  if v_origin is null or v_origin !~ '^[A-Z]{2}$' then raise exception 'กรุณาเลือกแหล่งที่มา'; end if;
  if length(v_sci) > 200 or length(coalesce(v_th, '')) > 200 or length(coalesce(v_note, '')) > 1000 then
    raise exception 'ข้อมูลยาวเกินไป';
  end if;
  perform pg_advisory_xact_lock(hashtext('rnd_varieties'));
  if v_old is null then
    if exists (select 1 from public.rnd_varieties where code = v_code) then
      raise exception using message = format('มีรหัสสายพันธุ์ %s อยู่แล้ว', v_code);
    end if;
    insert into public.rnd_varieties (code, sci_name, th_name, active, origin, note, updated_at, updated_by)
    values (v_code, v_sci, v_th, v_active, v_origin, v_note, now(), v_email);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (coalesce(v_email, '-'), 'account', 'lab', 'เพิ่มสายพันธุ์', v_code,
            jsonb_build_object('after', jsonb_build_object('code', v_code, 'sci_name', v_sci, 'th_name', v_th, 'origin', v_origin, 'note', v_note, 'active', v_active))::text);
    return v_code;
  end if;
  select * into old_row from public.rnd_varieties where code = v_old for update;
  if old_row.code is null then raise exception using message = format('ไม่พบสายพันธุ์ %s', v_old); end if;
  if v_code <> v_old then
    if exists (select 1 from public.rnd_lots where variety_code = v_old) then
      raise exception 'สายพันธุ์นี้มี Lot แล้ว — เปลี่ยนรหัสไม่ได้ (รหัส Lot มีรหัสสายพันธุ์อยู่ในตัว)';
    end if;
    if exists (select 1 from public.rnd_varieties where code = v_code) then
      raise exception using message = format('มีรหัสสายพันธุ์ %s อยู่แล้ว', v_code);
    end if;
  end if;
  update public.rnd_varieties set code = v_code, sci_name = v_sci, th_name = v_th, origin = v_origin, note = v_note,
         active = v_active, updated_at = now(), updated_by = v_email
   where code = v_old;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce(v_email, '-'), 'account', 'lab', 'แก้ไขสายพันธุ์', v_code,
          jsonb_build_object('before', to_jsonb(old_row),
            'after', jsonb_build_object('code', v_code, 'sci_name', v_sci, 'th_name', v_th, 'origin', v_origin, 'note', v_note, 'active', v_active))::text);
  return v_code;
end $$;
revoke all on function public.lab_save_variety(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.lab_save_variety(text, text, jsonb) to authenticated;

-- ---------- ลบสายพันธุ์ (เฉพาะที่ยังไม่มี Lot) ----------
create or replace function public.lab_delete_variety(p_bu text, p_code text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; v_reason text := nullif(btrim(p_reason), ''); v public.rnd_varieties;
begin
  if p_bu is null or not public.has_perm('lab_recipe', p_bu) then
    raise exception 'บัญชีนี้ไม่มีสิทธิ์ลบสายพันธุ์' using errcode = '42501';
  end if;
  if v_reason is null then raise exception 'กรุณาระบุเหตุผลที่ลบสายพันธุ์'; end if;
  if length(v_reason) > 500 then raise exception 'เหตุผลยาวเกิน 500 ตัวอักษร'; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  perform pg_advisory_xact_lock(hashtext('rnd_varieties'));
  select * into v from public.rnd_varieties where code = p_code for update;
  if v.code is null then raise exception using message = format('ไม่พบสายพันธุ์ %s', p_code); end if;
  if exists (select 1 from public.rnd_lots where variety_code = p_code) then
    raise exception 'สายพันธุ์นี้มี Lot แล้ว — ลบไม่ได้ ให้ปิดใช้งานแทน';
  end if;
  delete from public.rnd_varieties where code = p_code;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce(v_email, '-'), 'account', 'lab', 'ลบสายพันธุ์', p_code,
          jsonb_build_object('reason', v_reason, 'before', to_jsonb(v))::text);
end $$;
revoke all on function public.lab_delete_variety(text, text, text) from public, anon, authenticated;
grant execute on function public.lab_delete_variety(text, text, text) to authenticated;

-- ---------- สร้าง Lot: แหล่งที่มามาจากทะเบียนสายพันธุ์ (คัดจาก 0024 แก้เฉพาะส่วนแหล่งที่มา) ----------
create or replace function public.lab_create_lot(p_email text, p_bu text, p_variety text, p_tissue text, p_start date,
                                                 p_bottles integer, p_medium text, p_source text,
                                                 p_sterilization jsonb default null, p_start_step text default '1',
                                                 p_prep text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_name text; v_email text := lower(btrim(p_email));
  v_type text; v_seq int; v_id text; v_back boolean;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_ster jsonb := '[]'::jsonb; v_it jsonb; v_chem text; v_conc text; v_min numeric; v_ster_txt text := '';
  v_step text := coalesce(nullif(btrim(p_start_step), ''), '1');
  v_prep text := nullif(btrim(p_prep), ''); v_medium text := nullif(btrim(p_medium), '');
  v_src text;
begin
  v_name := public.lab_resolve_email(v_email, p_bu);
  if v_name is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  if not exists (select 1 from public.rnd_varieties where code = p_variety and active) then
    raise exception 'ไม่พบสายพันธุ์ %', coalesce(p_variety, '');
  end if;
  if p_tissue not in ('กิ่งพันธุ์', 'เมล็ด') then raise exception 'ประเภทเนื้อเยื่อไม่ถูกต้อง'; end if;
  if p_start is null then raise exception 'กรุณาระบุวันที่เริ่มเพาะ'; end if;
  if p_start > v_today then raise exception 'วันที่เริ่มเพาะต้องไม่เกินวันนี้'; end if;
  if p_bottles is null or p_bottles <= 0 then raise exception 'จำนวนขวดเริ่มต้นต้องมากกว่า 0'; end if;
  if not (v_step = any(array['1','2','3','4','5','6','7','8','9','10A','10B'])) then
    raise exception 'ขั้นเริ่มต้นไม่ถูกต้อง';
  end if;
  -- แหล่งที่มา = ของสายพันธุ์ (0035) — p_source ใช้เฉพาะเมื่อสายพันธุ์ยังไม่ได้กำหนดแหล่งที่มา
  select origin into v_src from public.rnd_varieties where code = p_variety;
  v_src := coalesce(v_src, upper(nullif(btrim(p_source), '')));
  if v_src is null or v_src !~ '^[A-Z]{2}$' then
    raise exception 'สายพันธุ์นี้ยังไม่ได้กำหนดแหล่งที่มา — ให้หัวหน้าห้องแล็ปกำหนดในเมนูสายพันธุ์ก่อน';
  end if;
  if nullif(btrim(p_medium), '') is not null
     and not exists (select 1 from public.rnd_media where name = p_medium) then
    raise exception 'ไม่พบสูตรอาหาร %', p_medium;
  end if;
  -- อาหารที่เตรียมไว้ (0024): ตัดยอดขวดจากครั้งที่เตรียม
  if v_prep is not null then
    v_medium := public.lab_prep_take(v_prep, v_medium, null, p_start, p_bottles);
  end if;

  -- การฟอกฆ่าเชื้อ: ทุกรายการต้องมี สารเคมี + ความเข้มข้น + ระยะเวลา (นาที > 0)
  if p_sterilization is not null and jsonb_typeof(p_sterilization) <> 'null' then
    if jsonb_typeof(p_sterilization) <> 'array' then raise exception 'ข้อมูลการฟอกฆ่าเชื้อไม่ถูกต้อง'; end if;
    if jsonb_array_length(p_sterilization) > 10 then raise exception 'การฟอกฆ่าเชื้อใส่ได้ไม่เกิน 10 สาร'; end if;
    for v_it in select value from jsonb_array_elements(p_sterilization) loop
      v_chem := nullif(btrim(v_it->>'chem'), '');
      v_conc := nullif(btrim(v_it->>'conc'), '');
      if v_chem is null then raise exception 'กรุณาระบุสารเคมีที่ใช้ฟอกฆ่าเชื้อ'; end if;
      if v_conc is null then raise exception 'กรุณาระบุความเข้มข้นของ %', v_chem; end if;
      if length(v_chem) > 100 or length(v_conc) > 50 then raise exception 'ข้อมูลการฟอกฆ่าเชื้อยาวเกินไป'; end if;
      begin
        v_min := (v_it->>'minutes')::numeric;
      exception when others then
        raise exception 'ระยะเวลาของ % ต้องเป็นตัวเลข (นาที)', v_chem;
      end;
      if v_min is null or v_min <= 0 or v_min > 1440 then raise exception 'ระยะเวลาของ % ต้องมากกว่า 0 และไม่เกิน 1,440 นาที', v_chem; end if;
      v_ster := v_ster || jsonb_build_array(jsonb_build_object('chem', v_chem, 'conc', v_conc, 'minutes', v_min));
      v_ster_txt := v_ster_txt || case when v_ster_txt = '' then '' else ', ' end || v_chem || ' ' || v_conc || ' ' || v_min::text || ' นาที';
    end loop;
  end if;

  v_type := case p_tissue when 'กิ่งพันธุ์' then 'B' else 'S' end;
  -- กันสองคนกดสร้างพร้อมกันได้ลำดับเดียวกัน
  perform pg_advisory_xact_lock(hashtext('rnd_lot_seq:' || p_variety || '-' || v_src));
  select coalesce(max(substring(lot_id from '-(\d+)$')::int), 0) + 1 into v_seq
    from public.rnd_lots
   where lot_id ~ ('^' || p_variety || '-' || v_src || '-[BS]-\d{6}-\d+$');
  v_id := p_variety || '-' || v_src || '-' || v_type || '-' || to_char(p_start, 'DDMMYY') || '-' || lpad(v_seq::text, 3, '0');
  if exists (select 1 from public.rnd_lots where lot_id = v_id) then
    raise exception 'รหัส Lot % ซ้ำ — ลองใหม่อีกครั้ง', v_id;
  end if;
  v_back := p_start <> v_today;

  insert into public.rnd_lots (lot_id, variety_code, tissue_type, start_date, start_bottles, start_medium, source,
                               recorder, created_at, backdated, sterilization, start_step, start_prep_id)
  values (v_id, p_variety, p_tissue, p_start, p_bottles, v_medium, v_src,
          v_name, now(), v_back, case when jsonb_array_length(v_ster) > 0 then v_ster end, v_step, v_prep);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'สร้าง Lot', v_id,
          format('%s · %s · เริ่ม %s · ขั้นที่ %s · %s ขวด%s%s%s',
                 p_variety, p_tissue, to_char(p_start, 'DD/MM/YYYY'), case v_step when '10A' then '10A (คัดแม่พันธุ์)' when '10B' then '10B (เร่งราก)' else v_step end, p_bottles,
                 coalesce(' · ' || v_medium, '') || coalesce(' (' || v_prep || ')', ''),
                 case when v_ster_txt <> '' then ' · ฟอกฆ่าเชื้อ: ' || v_ster_txt else '' end,
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));

  return jsonb_build_object('lot_id', v_id, 'backdated', v_back);
end;
$function$;

revoke all on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text, text) to authenticated;

-- ทะเบียนสายพันธุ์อ่านสาธารณะ เขียนผ่าน RPC เท่านั้น
revoke all on table public.rnd_varieties from public, anon, authenticated;
grant select on table public.rnd_varieties to anon, authenticated;

-- ตรวจหลังรัน:
-- select has_function_privilege('anon','public.lab_save_variety(text,text,jsonb)','execute'),          -- false
--        has_function_privilege('authenticated','public.lab_save_variety(text,text,jsonb)','execute'), -- true
--        has_table_privilege('anon','public.rnd_varieties','insert'),                                  -- false
--        has_table_privilege('authenticated','public.rnd_varieties','update');                         -- false
