-- 0018_lab_media_master.sql — สูตรอาหาร (Master Data) ในหน้า /lab/ (#media)
-- (1) rnd_media เพิ่มช่องรายละเอียดสูตร: รหัส, สูตรพื้นฐาน, pH, ปริมาตร, สารที่เติม (jsonb), ขั้น/สายพันธุ์ที่เหมาะ, สถานะ
--     ชื่อสูตร (name) ยังเป็น primary key และเป็นค่าที่ rnd_lots.start_medium / rnd_moves.medium อ้างถึงเหมือนเดิม
-- (2) เติมสูตรพื้นฐาน + สารที่เติมของสูตรเดิม 28 สูตรจากชื่อสูตร (รูปแบบ "MS + 2.0 mg/L BA + 0.2 mg/L NAA") — pH/ปริมาตร
--     ไม่มีในข้อมูลเดิมจึงเว้นว่าง (หน้าเว็บขึ้น "ยังไม่ระบุ")
-- (3) RPC lab_save_medium: สร้าง/แก้ไขสูตร — ตรวจอีเมลแบบเดียวกับ RPC เขียนอื่นของหน้า LAB (lab_resolve_email), เปลี่ยนชื่อสูตร
--     = แก้ชื่อในประวัติ Lot ทุกแถวให้ตามด้วย, เก็บ audit_log (หมวด lab) ทุกครั้ง — ไม่มีการลบสูตร (ปิดใช้งานแทน เพื่อเก็บประวัติ)
-- รันซ้ำได้

alter table public.rnd_media add column if not exists code          text;
alter table public.rnd_media add column if not exists base          text;
alter table public.rnd_media add column if not exists ph            numeric(4,2);
alter table public.rnd_media add column if not exists batch_l       numeric(8,2);
alter table public.rnd_media add column if not exists fill_ml       numeric(8,1);
alter table public.rnd_media add column if not exists ingredients   jsonb not null default '[]'::jsonb;
alter table public.rnd_media add column if not exists fit_steps     text[] not null default '{}';
alter table public.rnd_media add column if not exists fit_varieties text[] not null default '{}';
alter table public.rnd_media add column if not exists note          text;
alter table public.rnd_media add column if not exists active        boolean not null default true;
alter table public.rnd_media add column if not exists updated_at    timestamptz;
alter table public.rnd_media add column if not exists updated_by    text;
do $$ begin
  alter table public.rnd_media add constraint rnd_media_ph_chk check (ph is null or (ph >= 0 and ph <= 14));
exception when duplicate_object then null; end $$;
create unique index if not exists rnd_media_code_uq on public.rnd_media (lower(code)) where code is not null and code <> '';

-- (2) เติมจากชื่อสูตรเดิม — เฉพาะแถวที่ยังไม่มีข้อมูล (ไม่ทับสิ่งที่กรอกผ่านเว็บแล้ว)
update public.rnd_media m
   set base = split_part(m.name, ' + ', 1),
       ingredients = coalesce((
         select jsonb_agg(jsonb_build_object(
                  'kind', case when p[3] ~* '^(AC|charcoal)$' then 'other' else 'pgr' end,
                  'name', case when p[3] ~* '^(AC|charcoal)$' then 'Activated charcoal (AC)' else p[3] end,
                  'amount', p[1]::numeric, 'unit', p[2]) order by ord)
           from unnest(string_to_array(m.name, ' + ')) with ordinality as t(part, ord),
                regexp_match(t.part, '^([0-9.]+)\s*(mg/L|g/L|mL/L)\s+(.+)$') as p
          where t.ord > 1 and p is not null), '[]'::jsonb)
 where m.base is null and m.name ~ '^[0-9/]*MS( \+ |$)';

-- (3) สร้าง/แก้ไขสูตร
-- p_old_name = null → สร้างใหม่, ไม่ใช่ null → แก้สูตรชื่อนั้น
-- p_data = {name, code, base, ph, batch_l, fill_ml, ingredients:[{kind, name, amount, unit}], fit_steps:[...], fit_varieties:[...|'*'], note, active}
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
    delete from public.rnd_media where name = p_old_name;
  end if;

  update public.rnd_media set
    code = nullif(btrim(p_data->>'code'), ''), base = nullif(btrim(p_data->>'base'), ''), ph = v_ph,
    batch_l = nullif(p_data->>'batch_l', '')::numeric, fill_ml = nullif(p_data->>'fill_ml', '')::numeric,
    ingredients = v_ing, fit_steps = v_steps, fit_varieties = v_vars, note = nullif(btrim(p_data->>'note'), ''),
    active = coalesce((p_data->>'active')::boolean, true), updated_at = now(), updated_by = v_who
  where name = v_name;

  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (v_email, 'lab_email', 'lab', case when p_old_name is null then 'สร้างสูตรอาหาร' else 'แก้ไขสูตรอาหาร' end, v_name,
          jsonb_build_object('before', case when old_row.name is null then null else to_jsonb(old_row) end, 'after', p_data)::text);
  return v_name;
end $$;

revoke all on function public.lab_save_medium(text, text, text, jsonb) from public;
grant execute on function public.lab_save_medium(text, text, text, jsonb) to anon, authenticated;
