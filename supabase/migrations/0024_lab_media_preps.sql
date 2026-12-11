-- 0024_lab_media_preps.sql — บันทึกการเตรียมอาหาร (แท็บ "การเตรียมอาหาร" ในหน้าสูตรอาหาร, ผู้ใช้สั่ง 2026-10-20)
-- แต่ละครั้งที่เตรียม = 1 แถว (วันที่เตรียม, สูตร, ปริมาตร, ขนาดขวด, จำนวนขวดที่ได้) — กรอกย้อนหลังได้
-- ใช้ไปเท่าไร = ตัดยอดจากการบันทึกใน LAB: สร้าง Lot (ขวดเริ่มต้น) / ย้ายขั้น (ขวดที่ได้) ที่เลือกครั้งที่เตรียมนี้
--   คงเหลือ = ขวดที่ได้ − ขวดที่ใช้ — ครั้งที่เตรียมไม่บังคับเลือก (ข้อมูลเดิม/ช่วงเปลี่ยนผ่านไม่มี)
-- ไม่มีวันหมดอายุ (ผู้ใช้เลือก) — สูตรอาหาร (rnd_media) เป็นข้อมูลสูตรอย่างเดียว: ช่อง "ปริมาตรที่เตรียมต่อครั้ง" (batch_l) เลิกใช้ในหน้าเว็บ
--   (คอลัมน์ยังอยู่ — lab_save_medium ไม่แตะค่าเดิมถ้าไม่ได้ส่ง batch_l มา)
-- รันซ้ำได้

create table if not exists public.rnd_media_preps (
  prep_id     text primary key,                       -- MP-YYMM-NNN ตามเดือนของวันที่เตรียม
  bu          text not null default 'BU102',
  medium      text not null references public.rnd_media(name),
  prepared_on date not null,
  volume_l    numeric(8,2) not null check (volume_l > 0),
  bottle_size text not null check (bottle_size in ('4 oz', '8 oz', '12 oz')),
  fill_ml     numeric(8,1) check (fill_ml is null or fill_ml > 0),
  bottles     integer not null check (bottles > 0),
  ph          numeric(4,2) check (ph is null or (ph >= 0 and ph <= 14)),
  preparer    text not null,
  note        text,
  recorder    text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz,
  backdated   boolean not null default false
);
create index if not exists rnd_media_preps_medium_idx on public.rnd_media_preps (medium);
alter table public.rnd_media_preps enable row level security;
drop policy if exists rnd_media_preps_read on public.rnd_media_preps;
create policy rnd_media_preps_read on public.rnd_media_preps for select using (true);

alter table public.rnd_moves add column if not exists prep_id text references public.rnd_media_preps(prep_id);
alter table public.rnd_lots  add column if not exists start_prep_id text references public.rnd_media_preps(prep_id);
create index if not exists rnd_moves_prep_idx on public.rnd_moves (prep_id) where prep_id is not null;
create index if not exists rnd_lots_prep_idx  on public.rnd_lots (start_prep_id) where start_prep_id is not null;

-- ---------- ภายใน: ขวดที่ใช้ไปแล้ว / ตัดยอด ----------
create or replace function public.lab_prep_used(p_prep text)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(m.new_bottles) from public.rnd_moves m where m.prep_id = p_prep), 0)
       + coalesce((select sum(l.start_bottles) from public.rnd_lots l where l.start_prep_id = p_prep), 0);
$$;
revoke all on function public.lab_prep_used(text) from public, anon, authenticated;

-- ตรวจครั้งที่เตรียมก่อนตัดยอด: สูตรตรง / ขนาดขวดตรง (ย้ายขั้น) / ไม่ใช้ก่อนวันที่เตรียม / ขวดพอ → คืนชื่อสูตร
create or replace function public.lab_prep_take(p_prep text, p_medium text, p_size text, p_on date, p_n numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.rnd_media_preps; v_left numeric;
begin
  perform pg_advisory_xact_lock(hashtext('rnd_prep:' || p_prep));
  select * into r from public.rnd_media_preps where prep_id = p_prep;
  if r.prep_id is null then raise exception 'ไม่พบรายการเตรียมอาหาร %', p_prep; end if;
  if p_medium is not null and p_medium <> r.medium then
    raise exception 'อาหารที่เตรียม % เป็นสูตร % ไม่ตรงกับสูตรที่เลือก', p_prep, r.medium;
  end if;
  if p_size is not null and p_size <> r.bottle_size then
    raise exception 'อาหารที่เตรียม % เทใส่ขวด % ไม่ตรงกับขนาดขวดที่ได้ (%)', p_prep, r.bottle_size, p_size;
  end if;
  if p_on is not null and p_on < r.prepared_on then
    raise exception 'วันที่บันทึกต้องไม่ก่อนวันที่เตรียมอาหาร % (%)', p_prep, to_char(r.prepared_on, 'DD/MM/YYYY');
  end if;
  v_left := r.bottles - public.lab_prep_used(p_prep);
  if p_n > v_left then
    raise exception 'อาหารที่เตรียม % เหลือ % ขวด ไม่พอสำหรับ % ขวด', p_prep, v_left, p_n;
  end if;
  return r.medium;
end $$;
revoke all on function public.lab_prep_take(text, text, text, date, numeric) from public, anon, authenticated;

-- ---------- บันทึก/แก้ไขการเตรียมอาหาร ----------
-- p_prep_id = null → บันทึกใหม่ · p_data = {medium, prepared_on, volume_l, bottle_size, fill_ml, bottles, ph, preparer, note}
create or replace function public.lab_save_prep(p_email text, p_bu text, p_prep_id text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email)); v_who text := public.lab_resolve_email(p_email, p_bu);
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_medium text := nullif(btrim(p_data->>'medium'), '');
  v_on date; v_vol numeric; v_fill numeric; v_n numeric; v_ph numeric;
  v_size text := nullif(btrim(p_data->>'bottle_size'), '');
  v_by text := nullif(btrim(p_data->>'preparer'), '');
  v_note text := nullif(btrim(p_data->>'note'), '');
  old_row public.rnd_media_preps; v_used numeric; v_first date; v_seq int; v_id text;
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
  if v_medium is null or not exists (select 1 from public.rnd_media where name = v_medium) then raise exception 'กรุณาเลือกสูตรอาหาร'; end if;
  if v_on is null then raise exception 'กรุณาระบุวันที่เตรียม'; end if;
  if v_on > v_today then raise exception 'วันที่เตรียมต้องไม่เกินวันนี้'; end if;
  if v_vol is null or v_vol <= 0 or v_vol > 10000 then raise exception 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร'; end if;
  if v_size is null or v_size not in ('4 oz', '8 oz', '12 oz') then raise exception 'กรุณาเลือกขนาดขวด'; end if;
  if v_fill is not null and (v_fill <= 0 or v_fill > 2000) then raise exception 'ปริมาตรต่อขวดไม่ถูกต้อง'; end if;
  if v_n is null or v_n <= 0 or v_n <> trunc(v_n) or v_n > 1000000 then raise exception 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0'; end if;
  if v_ph is not null and (v_ph < 0 or v_ph > 14) then raise exception 'ค่า pH ต้องอยู่ระหว่าง 0–14'; end if;
  if length(coalesce(v_by, '')) > 100 or length(coalesce(v_note, '')) > 500 then raise exception 'ข้อความยาวเกินไป'; end if;
  v_by := coalesce(v_by, v_who);

  if p_prep_id is null then
    perform pg_advisory_xact_lock(hashtext('rnd_prep_seq'));
    select coalesce(max(substring(prep_id from '-(\d+)$')::int), 0) + 1 into v_seq
      from public.rnd_media_preps where prep_id like 'MP-' || to_char(v_on, 'YYMM') || '-%';
    v_id := 'MP-' || to_char(v_on, 'YYMM') || '-' || lpad(v_seq::text, 3, '0');
    insert into public.rnd_media_preps (prep_id, bu, medium, prepared_on, volume_l, bottle_size, fill_ml, bottles, ph,
                                        preparer, note, recorder, created_at, backdated)
    values (v_id, p_bu, v_medium, v_on, v_vol, v_size, v_fill, v_n, v_ph, v_by, v_note, v_who, now(), v_on <> v_today);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (v_email, 'lab_email', 'lab', 'บันทึกการเตรียมอาหาร', v_id,
            format('%s · เตรียม %s · %s ลิตร · %s ขวด (%s)%s', v_medium, to_char(v_on, 'DD/MM/YYYY'), v_vol, v_n, v_size,
                   case when v_on <> v_today then ' · บันทึกย้อนหลัง' else '' end));
    return v_id;
  end if;

  perform pg_advisory_xact_lock(hashtext('rnd_prep:' || p_prep_id));
  select * into old_row from public.rnd_media_preps where prep_id = p_prep_id for update;
  if old_row.prep_id is null then raise exception 'ไม่พบรายการเตรียมอาหาร %', p_prep_id; end if;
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
  update public.rnd_media_preps set medium = v_medium, prepared_on = v_on, volume_l = v_vol, bottle_size = v_size,
         fill_ml = v_fill, bottles = v_n, ph = v_ph, preparer = v_by, note = v_note, updated_at = now()
   where prep_id = p_prep_id;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'แก้ไขการเตรียมอาหาร', p_prep_id,
          jsonb_build_object('before', to_jsonb(old_row), 'after', p_data)::text);
  return p_prep_id;
end $$;
revoke all on function public.lab_save_prep(text, text, text, jsonb) from public, anon;
grant execute on function public.lab_save_prep(text, text, text, jsonb) to authenticated;

-- ลบรายการเตรียมอาหาร (เฉพาะที่ยังไม่ถูกใช้)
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
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ลบการเตรียมอาหาร', p_prep_id, jsonb_build_object('before', to_jsonb(old_row))::text);
end $$;
revoke all on function public.lab_delete_prep(text, text, text) from public, anon;
grant execute on function public.lab_delete_prep(text, text, text) to authenticated;

-- ---------- สร้าง Lot / ย้ายขั้น: เลือกครั้งที่เตรียมได้ (p_prep) ----------
drop function if exists public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text);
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
                               recorder, created_at, backdated, sterilization, start_step, start_prep_id)
  values (v_id, p_variety, p_tissue, p_start, p_bottles, v_medium, p_source,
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

revoke all on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text, text) from public, anon;
grant execute on function public.lab_create_lot(text, text, text, text, date, integer, text, text, jsonb, text, text) to authenticated;

drop function if exists public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text);

create or replace function public.lab_move_step(
  p_email text, p_bu text, p_lot text, p_cycle text, p_from_step text, p_to_step text, p_moved_on date,
  p_good int, p_good_size text, p_new int, p_new_size text, p_medium text, p_prep text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_email text := lower(btrim(p_email)); v_to_cycle text; v_back boolean;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_order text[] := array['1','2','3','4','5','6','7','8','9','10A','10B'];
  v_prep text := nullif(btrim(p_prep), ''); v_medium text := nullif(btrim(p_medium), '');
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
  if v_prep is not null then
    v_medium := public.lab_prep_take(v_prep, v_medium, p_new_size, p_moved_on, p_new);
  end if;
  v_back := p_moved_on <> v_today;

  insert into public.rnd_moves (lot_id, cycle, moved_on, from_step, to_step, to_cycle, good_bottles, good_size,
                                new_bottles, new_size, medium, recorder, created_at, backdated, prep_id)
  values (p_lot, p_cycle, p_moved_on, p_from_step, p_to_step, v_to_cycle, p_good, p_good_size,
          p_new, p_new_size, v_medium, v_name, now(), v_back, v_prep);

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', 'ย้ายขั้น', p_lot,
          format('%s ขั้น %s → %s ขั้น %s · %s ขวด (%s) → %s ขวด (%s) · %s%s%s',
                 p_cycle, coalesce(p_from_step, '?'), coalesce(v_to_cycle, p_cycle), p_to_step,
                 p_good, p_good_size, p_new, p_new_size, to_char(p_moved_on, 'DD/MM/YYYY'),
                 coalesce(' · ' || v_medium, '') || coalesce(' (' || v_prep || ')', ''),
                 case when v_back then ' · บันทึกย้อนหลัง' else '' end));
  return jsonb_build_object('to_cycle', coalesce(v_to_cycle, p_cycle), 'backdated', v_back);
end;
$$;
revoke all on function public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text, text) from public, anon;
grant execute on function public.lab_move_step(text, text, text, text, text, text, date, int, text, int, text, text, text) to authenticated;

-- ---------- เปลี่ยนชื่อสูตร: ตามไปแก้รายการเตรียมอาหารด้วย / batch_l ไม่ถูกล้างถ้าไม่ได้ส่งมา ----------
create or replace function public.lab_save_medium(p_email text, p_bu text, p_old_name text, p_data jsonb)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_who text := public.lab_resolve_email(p_email, p_bu);
  v_email text := lower(btrim(p_email));
  v_name text := nullif(btrim(p_data->>'name'), '');
  v_ing jsonb := coalesce(p_data->'ingredients', '[]'::jsonb);
  v_steps text[] := coalesce(array(select jsonb_array_elements_text(coalesce(p_data->'fit_steps', '[]'))), '{}');
  v_vars  text[] := coalesce(array(select jsonb_array_elements_text(coalesce(p_data->'fit_varieties', '[]'))), '{}');
  v_ph numeric := nullif(p_data->>'ph', '')::numeric;
  old_row public.rnd_media;
  e jsonb;
begin
  if v_who is null then raise exception 'อีเมลนี้ไม่มีสิทธิ์กรอกข้อมูล LAB'; end if;
  if p_bu <> 'BU102' then raise exception 'BU นี้ยังไม่มีข้อมูล LAB'; end if;
  if v_name is null then raise exception 'กรุณาระบุชื่อสูตรอาหาร'; end if;
  if length(v_name) > 160 then raise exception 'ชื่อสูตรยาวเกินไป'; end if;
  if v_ph is not null and (v_ph < 0 or v_ph > 14) then raise exception 'ค่า pH ต้องอยู่ระหว่าง 0–14'; end if;
  if jsonb_typeof(v_ing) <> 'array' or jsonb_array_length(v_ing) > 40 then raise exception 'รายการสารไม่ถูกต้อง'; end if;
  for e in select * from jsonb_array_elements(v_ing) loop
    if nullif(btrim(e->>'name'), '') is null then raise exception 'สารทุกรายการต้องมีชื่อ'; end if;
    if (e->>'amount') is null or (e->>'amount')::numeric <= 0 then raise exception 'ปริมาณของ % ต้องมากกว่า 0', e->>'name'; end if;
    if nullif(btrim(e->>'unit'), '') is null then raise exception 'กรุณาระบุหน่วยของ %', e->>'name'; end if;
  end loop;
  if exists (select 1 from unnest(v_steps) s where s not in ('1','2','3','4','5','6','7','8','9','10A','10B')) then
    raise exception 'ขั้นที่เลือกไม่ถูกต้อง';
  end if;
  if exists (select 1 from unnest(v_vars) v where v <> '*' and not exists (select 1 from public.rnd_varieties r where r.code = v)) then
    raise exception 'สายพันธุ์ที่เลือกไม่มีในระบบ';
  end if;
  if nullif(btrim(p_data->>'code'), '') is not null and exists (
       select 1 from public.rnd_media m where lower(m.code) = lower(btrim(p_data->>'code')) and m.name is distinct from p_old_name) then
    raise exception 'รหัสสูตร % ถูกใช้แล้ว', btrim(p_data->>'code');
  end if;

  perform pg_advisory_xact_lock(hashtext('rnd_media'));
  if p_old_name is null then
    if exists (select 1 from public.rnd_media where name = v_name) then raise exception 'มีสูตรชื่อนี้อยู่แล้ว'; end if;
  else
    select * into old_row from public.rnd_media where name = p_old_name for update;
    if not found then raise exception 'ไม่พบสูตรที่จะแก้ไข'; end if;
    if v_name <> p_old_name and exists (select 1 from public.rnd_media where name = v_name) then raise exception 'มีสูตรชื่อนี้อยู่แล้ว'; end if;
  end if;

  if p_old_name is null then
    insert into public.rnd_media (name) values (v_name);
  elsif v_name <> p_old_name then
    insert into public.rnd_media (name) values (v_name);
    update public.rnd_lots  set start_medium = v_name where start_medium = p_old_name;
    update public.rnd_moves set medium = v_name       where medium = p_old_name;
    update public.rnd_media_preps set medium = v_name where medium = p_old_name;
    delete from public.rnd_media where name = p_old_name;
  end if;

  update public.rnd_media set
    code = nullif(btrim(p_data->>'code'), ''), base = nullif(btrim(p_data->>'base'), ''), ph = v_ph,
    batch_l = case when p_data ? 'batch_l' then nullif(p_data->>'batch_l', '')::numeric else batch_l end, fill_ml = nullif(p_data->>'fill_ml', '')::numeric,
    ingredients = v_ing, fit_steps = v_steps, fit_varieties = v_vars, note = nullif(btrim(p_data->>'note'), ''),
    active = coalesce((p_data->>'active')::boolean, true), updated_at = now(), updated_by = v_who
  where name = v_name;

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', case when p_old_name is null then 'สร้างสูตรอาหาร' else 'แก้ไขสูตรอาหาร' end, v_name,
          jsonb_build_object('before', case when old_row.name is null then null else to_jsonb(old_row) end, 'after', p_data)::text);
  return v_name;
end $$;

revoke all on function public.lab_save_medium(text, text, text, jsonb) from public, anon;
grant execute on function public.lab_save_medium(text, text, text, jsonb) to authenticated;
