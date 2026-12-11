-- 0034 — สูตรอาหารเป็นความลับ: เรียกด้วยรหัส M แทนชื่อที่บอกส่วนผสม (ผู้ใช้สั่ง 2026-11-10)
--   (1) สูตรที่ยังไม่มีรหัสได้รหัสถัดไป (M62)
--   (2) ชื่อสูตร (rnd_media.name = คีย์ที่ Lot/ย้ายขั้น/การเตรียมอ้างถึง) เปลี่ยนเป็นรหัส M ทุกตาราง
--       ชื่อเดิมเก็บใน rnd_media.legacy_name (อ่านได้เฉพาะคนที่เข้าหน้า LAB)
--   (3) rnd_media / rnd_media_preps (ส่วนผสม/ปริมาณ) อ่านได้เฉพาะบัญชีที่เข้าหน้า LAB ได้ (lab_can_view) — anon อ่านไม่ได้
--   (4) lab_save_recipe: ชื่อสูตร = รหัส M เสมอ (ไม่รับชื่อจากฟอร์ม, เปลี่ยนชื่อไม่ได้)

-- ---------- (3) ใครอ่านสูตรได้ = คนที่ lab_whoami ผ่าน (เจ้าหน้าที่ทีม LAB หรือบัญชีเว็บที่ active) ----------
create or replace function public.lab_can_view()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists (select 1 from public.lab_staff s where s.user_id = auth.uid() and s.is_active and 'lab' = any(s.teams))
    or exists (select 1 from public.profiles p where p.user_id = auth.uid() and coalesce(p.is_active, true)
               and not exists (select 1 from public.lab_staff x where x.user_id = auth.uid())));
$$;
revoke all on function public.lab_can_view() from public, anon, authenticated;
grant execute on function public.lab_can_view() to authenticated;

begin;
-- ---------- (1) ให้รหัสสูตรที่ยังไม่มี ----------
do $$
declare r record; v_seq int;
begin
  for r in select name from public.rnd_media where code is null order by name loop
    select coalesce(max(substring(code from '^M(\d+)$')::int), 0) + 1 into v_seq from public.rnd_media where code ~ '^M\d+$';
    update public.rnd_media set code = 'M' || v_seq where name = r.name;
  end loop;
end $$;

-- ---------- (2) เปลี่ยนชื่อเป็นรหัส ----------
alter table public.rnd_media add column if not exists legacy_name text;
alter table public.rnd_media_preps drop constraint if exists rnd_media_preps_medium_fkey;
create temp table _ren on commit drop as select name as old, code as new from public.rnd_media where name <> code;
update public.rnd_media m set legacy_name = coalesce(m.legacy_name, r.old), name = r.new from _ren r where m.name = r.old;
update public.rnd_media_preps p set medium = r.new from _ren r where p.medium = r.old;
update public.rnd_lots l set start_medium = r.new from _ren r where l.start_medium = r.old;
update public.rnd_moves v set medium = r.new from _ren r where v.medium = r.old;
alter table public.rnd_media_preps add constraint rnd_media_preps_medium_fkey
  foreign key (medium) references public.rnd_media(name) on update cascade;

-- ---------- (3) จำกัดสิทธิ์อ่าน ----------
drop policy if exists rnd_media_read on public.rnd_media;
drop policy if exists rnd_media_preps_read on public.rnd_media_preps;
create policy rnd_media_read on public.rnd_media for select to authenticated using (public.lab_can_view());
create policy rnd_media_preps_read on public.rnd_media_preps for select to authenticated using (public.lab_can_view());
revoke all on public.rnd_media, public.rnd_media_preps from public, anon, authenticated;
grant select on public.rnd_media, public.rnd_media_preps to authenticated;
commit;

-- ---------- (4) ตั้ง/แก้สูตร: ชื่อ = รหัส ----------
create or replace function public.lab_save_recipe(p_bu text, p_old_name text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text; v_who text;
  v_name text;   -- ชื่อสูตร = รหัส M (0034) — ไม่รับชื่อจาก p_data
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
  if v_phase is null or v_phase not in ('Initiation', 'Multiplication', 'Callus', 'Rooting') then
    raise exception 'กรุณาเลือกช่วงที่ใช้สูตร (Type)';
  end if;
  if length(coalesce(v_base, '')) > 40 or length(coalesce(v_note, '')) > 500 then raise exception 'ข้อความยาวเกินไป'; end if;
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
  v_name := p_old_name;
  select x.code into v_dup from public.rnd_media x
   where x.name is distinct from p_old_name and x.active is not false
     and public.lab_media_same(v_base, v_ings, x.base, x.ingredients)
   order by x.name limit 1;
  if v_dup is not null then raise exception using message = format('ส่วนผสมตรงกับสูตร "%s" ที่มีอยู่แล้ว', v_dup); end if;

  if p_old_name is null then
    select coalesce(max(substring(code from '^M(\d+)$')::int), 0) + 1 into v_seq
      from public.rnd_media where code ~ '^M\d+$';
    v_code := 'M' || v_seq; v_name := v_code;
    insert into public.rnd_media (name, code, phase, base, ingredients, ph, ph_min, ph_max, fill_ml, note, active, source,
                                  created_at, created_by, updated_at, updated_by)
    values (v_name, v_code, v_phase, v_base, v_ings, v_ph, v_min, v_max, v_fill, v_note, v_active, 'recipe',
            now(), v_who, now(), v_who);
    insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
    values (coalesce(v_email, '-'), 'account', 'lab', 'ตั้งสูตรอาหาร', v_code,
            jsonb_build_object('after', (select to_jsonb(m) from public.rnd_media m where m.name = v_name))::text);
    return v_code;
  end if;

  v_used := exists (select 1 from public.rnd_media_preps p where p.medium = p_old_name)
         or exists (select 1 from public.rnd_lots l where l.start_medium = p_old_name)
         or exists (select 1 from public.rnd_moves v where v.medium = p_old_name);
  if v_used and (coalesce(v_base, '') <> coalesce(old_row.base, '') or v_ings is distinct from old_row.ingredients) then
    raise exception 'สูตรนี้ถูกเตรียม/ใช้กับ Lot แล้ว — แก้ส่วนผสมไม่ได้ ให้ตั้งเป็นสูตรใหม่';
  end if;
  update public.rnd_media set code = old_row.code, phase = v_phase, base = v_base, ingredients = v_ings, ph = v_ph, ph_min = v_min, ph_max = v_max,
         fill_ml = v_fill, note = v_note, active = v_active, source = old_row.source, batch_l = old_row.batch_l,
         fit_steps = old_row.fit_steps, fit_varieties = old_row.fit_varieties,
         created_at = old_row.created_at, created_by = old_row.created_by, updated_at = now(), updated_by = v_who
   where name = v_name;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce(v_email, '-'), 'account', 'lab', 'แก้ไขสูตรอาหาร', v_name,
          jsonb_build_object('before', to_jsonb(old_row), 'after', (select to_jsonb(m) from public.rnd_media m where m.name = v_name))::text);
  return coalesce(old_row.code, v_name);
end $$;
revoke all on function public.lab_save_recipe(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.lab_save_recipe(text, text, jsonb) to authenticated;
