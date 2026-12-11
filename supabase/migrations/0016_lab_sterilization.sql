-- 0016: ข้อมูลการฟอกฆ่าเชื้อของ Lot (ผู้ใช้สั่ง 2026-10-12)
-- เก็บใน rnd_lots.sterilization เป็น jsonb array หนึ่งรายการต่อสารเคมี:
--   [{"chem": "Clorox (NaOCl)", "conc": "10%", "minutes": 15}, ...]
-- lab_create_lot รับพารามิเตอร์ที่ 9 p_sterilization (ไม่บังคับ — Lot เดิม/ไม่ทราบ = null)
-- รันซ้ำได้

alter table public.rnd_lots add column if not exists sterilization jsonb;

drop function if exists public.lab_create_lot(text, text, text, text, date, integer, text, text);

create or replace function public.lab_create_lot(p_email text, p_bu text, p_variety text, p_tissue text, p_start date,
                                                 p_bottles integer, p_medium text, p_source text,
                                                 p_sterilization jsonb default null)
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
  if p_source is null or p_source !~ '^[A-Z]{2}$' then raise exception 'แหล่งที่มาไม่ถูกต้อง'; end if;
  if nullif(btrim(p_medium), '') is not null
     and not exists (select 1 from public.rnd_media where name = p_medium) then
    raise exception 'ไม่พบสูตรอาหาร %', p_medium;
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
  perform pg_advisory_xact_lock(hashtext('rnd_lot_seq:' || p_variety || '-' || p_source));
  select coalesce(max(substring(lot_id from '-(\d+)$')::int), 0) + 1 into v_seq
    from public.rnd_lots
   where lot_id ~ ('^' || p_variety || '-' || p_source || '-[BS]-\d{6}-\d+$');
  v_id := p_variety || '-' || p_source || '-' || v_type || '-' || to_char(p_start, 'DDMMYY') || '-' || lpad(v_seq::text, 3, '0');
  if exists (select 1 from public.rnd_lots where lot_id = v_id) then
    raise exception 'รหัส Lot % ซ้ำ — ลองใหม่อีกครั้ง', v_id;
  end if;
  v_back := p_start <> v_today;

  insert into public.rnd_lots (lot_id, variety_code, tissue_type, start_date, start_bottles, start_medium, source,
                               recorder, created_at, backdated, sterilization)
  values (v_id, p_variety, p_tissue, p_start, p_bottles, nullif(btrim(p_medium), ''), p_source,
          v_name, now(), v_back, case when jsonb_array_length(v_ster) > 0 then v_ster end);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'สร้าง Lot', v_id,
          format('%s · %s · เริ่ม %s · %s ขวด%s%s%s',
                 p_variety, p_tissue, to_char(p_start, 'DD/MM/YYYY'), p_bottles,
                 coalesce(' · ' || nullif(btrim(p_medium), ''), ''),
                 case when v_ster_txt <> '' then ' · ฟอกฆ่าเชื้อ: ' || v_ster_txt else '' end,
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));

  return jsonb_build_object('lot_id', v_id, 'backdated', v_back);
end;
$function$;

revoke all on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb) from public;
grant execute on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb) to anon, authenticated;
