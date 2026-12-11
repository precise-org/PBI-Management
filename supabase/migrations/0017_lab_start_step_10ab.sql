-- 0017: สร้าง Lot เลือกขั้นเริ่มต้นได้ + 10A/10B เป็นขั้นของ R&D ในหน้า LAB (ผู้ใช้สั่ง 2026-10-12) — รันหลัง 0016, รันซ้ำได้
-- (1) rnd_lots.start_step: ขั้นที่ขวดเริ่มต้นของ Lot อยู่ (null = ขั้นที่ 1 แบบเดิม) — view lab_lot_opening ใช้แทน '1' ตายตัว
--     lab_create_lot รับพารามิเตอร์ที่ 10 p_start_step (default '1'; เลือกได้ 1–9, 10A, 10B; Cycle เริ่มที่ C0 เสมอ)
-- (2) lab_move_step: ลำดับขั้นในห้อง LAB = 1–9, 10A, 10B — ย้ายไปขั้นที่อยู่ถัดไปในลำดับนี้ได้ทุกขั้น (9 → 10A/10B, 10A → 10B)
--     "ทำ Sub-Culture" เดิมยังอยู่: จากขั้นที่ 9 หรือ 10A ไปขั้นที่ 6 ของ Cycle ถัดไป (สูงสุด C3)

alter table public.rnd_lots add column if not exists start_step text;
do $$ begin
  alter table public.rnd_lots add constraint rnd_lots_start_step_chk
    check (start_step is null or start_step in ('1','2','3','4','5','6','7','8','9','10A','10B'));
exception when duplicate_object then null; end $$;

create or replace view public.lab_lot_opening with (security_invoker = true) as
with old_pos as (
  select m.lot_id,
         coalesce(m.to_cycle, m.cycle, 'C0')                                                          as cycle,
         m.to_step                                                                                    as step,
         sum(coalesce(m.new_bottles, m.good_bottles, 0))                                              as base,
         min(m.moved_on)                                                                              as since,
         (array_agg(m.medium   order by coalesce(m.new_bottles, m.good_bottles, 0) desc, m.id))[1]   as medium,
         (array_agg(m.new_size order by coalesce(m.new_bottles, m.good_bottles, 0) desc, m.id))[1]   as size
    from public.rnd_moves m
   where m.created_at is null
   group by m.lot_id, coalesce(m.to_cycle, m.cycle, 'C0'), m.to_step
)
select p.lot_id, p.cycle, p.step, greatest(0, p.base) as bottles, p.since, p.medium, p.size, true as from_old_moves
  from old_pos p
union all
select l.lot_id, 'C0', coalesce(l.start_step, '1'),
       greatest(0,
         coalesce(l.start_bottles, 0)::numeric
         - coalesce((select sum(x.bottles) from public.rnd_losses x
                      where x.lot_id = l.lot_id and x.created_at is null), 0)
         - coalesce((select sum(d.sent_bottles) from public.rnd_deliveries d
                      where d.lot_id = l.lot_id and d.created_at is null and d.status <> 'ตีกลับ'), 0)),
       l.start_date, l.start_medium, null::text, false
  from public.rnd_lots l
 where not exists (select 1 from public.rnd_moves m where m.lot_id = l.lot_id and m.created_at is null);

grant select on public.lab_lot_opening to anon, authenticated;

drop function if exists public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb);

create or replace function public.lab_create_lot(p_email text, p_bu text, p_variety text, p_tissue text, p_start date,
                                                 p_bottles integer, p_medium text, p_source text,
                                                 p_sterilization jsonb default null, p_start_step text default '1')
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
                               recorder, created_at, backdated, sterilization, start_step)
  values (v_id, p_variety, p_tissue, p_start, p_bottles, nullif(btrim(p_medium), ''), p_source,
          v_name, now(), v_back, case when jsonb_array_length(v_ster) > 0 then v_ster end, v_step);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'สร้าง Lot', v_id,
          format('%s · %s · เริ่ม %s · ขั้นที่ %s · %s ขวด%s%s%s',
                 p_variety, p_tissue, to_char(p_start, 'DD/MM/YYYY'), case v_step when '10A' then '10A (คัดแม่พันธุ์)' when '10B' then '10B (เร่งราก)' else v_step end, p_bottles,
                 coalesce(' · ' || nullif(btrim(p_medium), ''), ''),
                 case when v_ster_txt <> '' then ' · ฟอกฆ่าเชื้อ: ' || v_ster_txt else '' end,
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));

  return jsonb_build_object('lot_id', v_id, 'backdated', v_back);
end;
$function$;

revoke all on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text) from public;
grant execute on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text) to anon, authenticated;

create or replace function public.lab_move_step(
  p_email text, p_bu text, p_lot text, p_cycle text, p_from_step text, p_to_step text, p_moved_on date,
  p_good int, p_good_size text, p_new int, p_new_size text, p_medium text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_to_cycle text; v_back boolean;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_order text[] := array['1','2','3','4','5','6','7','8','9','10A','10B'];
begin
  v_name := public.lab_assert_action(v_email, p_bu, p_lot, p_cycle, p_from_step, p_moved_on, p_good);
  if p_to_step is null or not (p_to_step = any(v_order)) then raise exception 'ขั้นปลายทางไม่ถูกต้อง'; end if;
  if p_from_step in ('9', '10A') and p_to_step = '6' then
    -- ทำ Sub-Culture: วนกลับขั้นที่ 6 ของ Cycle ถัดไป
    if substring(p_cycle from 2)::int >= 3 then raise exception 'Cycle % เป็นรอบสุดท้ายแล้ว — วนกลับขั้นที่ 6 อีกไม่ได้', p_cycle; end if;
    v_to_cycle := 'C' || (substring(p_cycle from 2)::int + 1);
  elsif p_from_step is not null and p_from_step = any(v_order)
        and array_position(v_order, p_to_step) <= array_position(v_order, p_from_step) then
    raise exception 'ย้ายได้เฉพาะไปขั้นถัดไป';
  end if;
  if p_new is null or p_new <= 0 then raise exception 'จำนวนขวดที่ได้ต้องมากกว่า 0'; end if;
  if p_good_size is null or p_good_size not in ('4 oz', '8 oz', '12 oz')
     or p_new_size is null or p_new_size not in ('4 oz', '8 oz', '12 oz') then
    raise exception 'กรุณาเลือกขนาดขวด';
  end if;
  if nullif(btrim(p_medium), '') is not null and not exists (select 1 from public.rnd_media where name = p_medium) then
    raise exception 'ไม่พบสูตรอาหาร %', p_medium;
  end if;
  v_back := p_moved_on <> v_today;

  insert into public.rnd_moves (lot_id, cycle, moved_on, from_step, to_step, to_cycle, good_bottles, good_size,
                                new_bottles, new_size, medium, recorder, created_at, backdated)
  values (p_lot, p_cycle, p_moved_on, p_from_step, p_to_step, v_to_cycle, p_good, p_good_size,
          p_new, p_new_size, nullif(btrim(p_medium), ''), v_name, now(), v_back);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ย้ายขั้น', p_lot,
          format('%s ขั้น %s → %s ขั้น %s · %s ขวด (%s) → %s ขวด (%s) · %s%s%s',
                 p_cycle, coalesce(p_from_step, '?'), coalesce(v_to_cycle, p_cycle), p_to_step,
                 p_good, p_good_size, p_new, p_new_size, to_char(p_moved_on, 'DD/MM/YYYY'),
                 coalesce(' · ' || nullif(btrim(p_medium), ''), ''),
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));
  return jsonb_build_object('to_cycle', coalesce(v_to_cycle, p_cycle), 'backdated', v_back);
end;
$$;
revoke all on function public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text) from public;
grant execute on function public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text) to anon, authenticated;
