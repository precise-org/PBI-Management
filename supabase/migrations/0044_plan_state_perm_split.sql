-- 0044_plan_state_perm_split.sql — plan_state_save / plan_state_get ตรวจสิทธิ์ตามส่วนที่แก้ (ผู้ใช้อนุมัติเลข 0044 เมื่อ 2026-12-01)
-- (Session Planning, ตามงานส่งต่อจาก Session Admin หลัง migration 0041 แยกสิทธิ์ตามเมนู)
--
-- เดิม: plan_state_save ตรวจ has_perm('plan_edit') ทั้งก้อน แต่ plan_state เก็บทั้ง Batch, ค่ามาตรฐาน (M, g) และเจ้าหน้าที่/ภาระงาน (staff) ไว้ก้อนเดียวกัน
-- ใหม่: เทียบ p_data กับข้อมูลเดิมเป็นส่วนๆ แล้วตรวจสิทธิ์ของส่วนที่เปลี่ยนจริง
--   batches                                   → plan_edit    (แก้แผนการผลิต (Batch))
--   M, g                                      → master_edit  (แก้ค่ามาตรฐานการผลิต)
--   staff: ขั้นที่ทำได้/% เวลา/ความเร็ว/วันลา   → load_edit    (จัดการภาระงาน)
--   staff: เพิ่ม/ลบคน, ชื่อ/อีเมล/ทีม/ใช้งาน    → staff_edit หรือ load_edit (หน้าเจ้าหน้าที่เขียนรายชื่อลง plan_state ด้วย)
--   key อื่นนอกเหนือจากนี้                     → plan_edit
--   แถวแรกของ BU (ยังไม่เคยบันทึก)              → ต้องมีครบ plan_edit + load_edit + master_edit
-- ต้องมีอย่างน้อยหนึ่งสิทธิ์ (plan/load/master/staff) ถึงบันทึกได้ — Role เดิมที่มี plan_edit ได้ load_edit/master_edit/staff_edit อัตโนมัติจาก 0041 จึงไม่มีใครใช้ไม่ได้
-- ข้อยกเว้นที่ตั้งใจ: เปรียบเทียบ M/g เฉพาะ key ที่มีทั้งสองฝั่ง (หน้าเว็บเติมค่าตั้งต้นใหม่ใน M ตอนโหลด ไม่ควรนับเป็นการแก้โดยคนที่แก้แค่ Batch)
--
-- plan_state_get เพิ่มคอลัมน์ can_plan/can_load/can_master/can_staff (can_edit = มีอย่างน้อยหนึ่งสิทธิ์) — ต้อง drop แล้วสร้างใหม่เพราะเปลี่ยนคอลัมน์ที่คืน
-- ตามกฎ GRANT: revoke ทุก role แล้ว grant เฉพาะที่ต้องการ

-- ตัวช่วยภายใน: สิทธิ์ที่ต้องมีสำหรับการเปลี่ยน p_old → p_new (คืนเซตของ 'plan','master','load','staff_or_load')
create or replace function public.plan_state_required(p_old jsonb, p_new jsonb)
returns text[] language plpgsql immutable set search_path = '' as $$
declare
  need text[] := '{}';
  k text; o jsonb; n jsonb; sk text;
  op jsonb; np jsonb; pid text;
  ident text[] := array['id','name','email','off','acct','team'];
  loadk text[] := array['stages','pct','speed','leave'];
  ostaff jsonb := coalesce(p_old->'staff', '[]'::jsonb);
  nstaff jsonb := coalesce(p_new->'staff', '[]'::jsonb);
  m_old jsonb; m_new jsonb; st text;
  team_changed boolean;
  dflt jsonb;
begin
  -- batches
  if (p_old->'batches') is distinct from (p_new->'batches') then need := array_append(need, 'plan'::text); end if;

  -- other top-level keys → plan
  for k in select distinct x from (select jsonb_object_keys(p_old) x union select jsonb_object_keys(p_new)) q loop
    continue when k in ('M','g','batches','staff');
    if (p_old->k) is distinct from (p_new->k) then need := array_append(need, 'plan'::text); end if;
  end loop;

  -- g: compare keys present on both sides
  if jsonb_typeof(p_old->'g') = 'object' and jsonb_typeof(p_new->'g') = 'object' then
    for k in select jsonb_object_keys(p_old->'g') loop
      if (p_new->'g') ? k and (p_old->'g'->k) is distinct from (p_new->'g'->k) then need := array_append(need, 'master'::text); end if;
    end loop;
  elsif (p_old->'g') is distinct from (p_new->'g') then need := array_append(need, 'master'::text);
  end if;

  -- M: per stage, per field present on both sides
  if jsonb_typeof(p_old->'M') = 'object' and jsonb_typeof(p_new->'M') = 'object' then
    for st in select jsonb_object_keys(p_old->'M') loop
      if not ((p_new->'M') ? st) then need := array_append(need, 'master'::text); continue; end if;
      m_old := p_old->'M'->st; m_new := p_new->'M'->st;
      if jsonb_typeof(m_old) = 'object' and jsonb_typeof(m_new) = 'object' then
        for k in select jsonb_object_keys(m_old) loop
          if m_new ? k and (m_old->k) is distinct from (m_new->k) then need := array_append(need, 'master'::text); end if;
        end loop;
      elsif m_old is distinct from m_new then need := array_append(need, 'master'::text);
      end if;
    end loop;
  elsif (p_old->'M') is distinct from (p_new->'M') then need := array_append(need, 'master'::text);
  end if;

  -- staff
  if jsonb_typeof(ostaff) <> 'array' or jsonb_typeof(nstaff) <> 'array' then
    if ostaff is distinct from nstaff then need := array_append(need, 'load'::text); end if;
  else
    -- added people
    for np in select e.value from jsonb_array_elements(nstaff) e loop
      pid := np->>'id';
      if pid is null or not exists (select 1 from jsonb_array_elements(ostaff) e where e.value->>'id' = pid) then need := array_append(need, 'staff_or_load'::text); end if;
    end loop;
    -- removed people / changed people
    for op in select e.value from jsonb_array_elements(ostaff) e loop
      pid := op->>'id';
      select e.value into np from jsonb_array_elements(nstaff) e where e.value->>'id' = pid limit 1;
      if np is null then need := array_append(need, 'staff_or_load'::text); continue; end if;
      team_changed := (op->'team') is distinct from (np->'team');
      for sk in select distinct x from (select jsonb_object_keys(op) x union select jsonb_object_keys(np)) q loop
        dflt := case sk when 'stages' then '[]'::jsonb when 'leave' then '[]'::jsonb when 'speed' then '{}'::jsonb when 'pct' then '100'::jsonb when 'off' then 'false'::jsonb else 'null'::jsonb end;
        o := coalesce(op->sk, dflt); n := coalesce(np->sk, dflt);
        if o is not distinct from n then continue; end if;
        if sk = any(ident) then need := array_append(need, 'staff_or_load'::text);
        elsif sk = any(loadk) and team_changed then need := array_append(need, 'staff_or_load'::text);  -- เปลี่ยนทีมทำให้ขั้นที่ทำได้ถูกรีเซ็ตตามทีม
        else need := array_append(need, 'load'::text);
        end if;
      end loop;
    end loop;
  end if;

  return (select coalesce(array_agg(distinct x), '{}') from unnest(need) x);
end $$;
revoke all on function public.plan_state_required(jsonb, jsonb) from public, anon, authenticated;

-- อ่านแผน (เพิ่มสิทธิ์รายส่วน)
drop function if exists public.plan_state_get(text);
create function public.plan_state_get(p_bu text)
returns table (data jsonb, version integer, updated_at timestamptz, updated_name text,
               can_edit boolean, can_plan boolean, can_load boolean, can_master boolean, can_staff boolean)
language plpgsql stable security definer set search_path = '' as $$
declare cp boolean; cl boolean; cm boolean; cs boolean;
begin
  if auth.uid() is null then
    raise exception 'ต้องเข้าสู่ระบบก่อนดูแผนการผลิต' using errcode = '42501';
  end if;
  cp := public.has_perm('plan_edit', p_bu); cl := public.has_perm('load_edit', p_bu);
  cm := public.has_perm('master_edit', p_bu); cs := public.has_perm('staff_edit', p_bu);
  return query
    select s.data, coalesce(s.version, 0), s.updated_at, s.updated_name, (cp or cl or cm or cs), cp, cl, cm, cs
      from (select 1) one
      left join public.plan_state s on s.bu = p_bu;
end $$;
revoke all on function public.plan_state_get(text) from public, anon, authenticated;
grant execute on function public.plan_state_get(text) to authenticated;

-- บันทึกแผน: ตรวจสิทธิ์ตามส่วนที่เปลี่ยน
create or replace function public.plan_state_save(p_bu text, p_data jsonb, p_version integer)
returns table (version integer, updated_at timestamptz, updated_name text)
language plpgsql security definer set search_path = '' as $$
declare
  v_cur  integer;
  v_new  integer;
  v_old  jsonb;
  v_name text := public.plan_actor_name();
  v_now  timestamptz := now();
  cp boolean; cl boolean; cm boolean; cs boolean;
  need text[];
  x text;
begin
  if p_bu is null or auth.uid() is null then
    raise exception 'ไม่มีสิทธิ์แก้แผนการผลิตของ %', coalesce(p_bu, '-') using errcode = '42501';
  end if;
  cp := public.has_perm('plan_edit', p_bu); cl := public.has_perm('load_edit', p_bu);
  cm := public.has_perm('master_edit', p_bu); cs := public.has_perm('staff_edit', p_bu);
  if not (cp or cl or cm or cs) then
    raise exception 'ไม่มีสิทธิ์แก้แผนการผลิตของ %', p_bu using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object'
     or not (p_data ? 'M' and p_data ? 'batches' and p_data ? 'staff') then
    raise exception 'ข้อมูลแผนไม่ถูกต้อง';
  end if;
  if pg_column_size(p_data) > 1048576 then
    raise exception 'ข้อมูลแผนใหญ่เกิน 1 MB';
  end if;

  perform pg_advisory_xact_lock(hashtext('plan_state:' || p_bu));
  select s.version, s.data into v_cur, v_old from public.plan_state s where s.bu = p_bu;
  if coalesce(v_cur, 0) <> coalesce(p_version, 0) then
    raise exception 'plan_conflict' using errcode = '40001',
      detail = format('มีผู้อื่นบันทึกแผนไปแล้ว (เวอร์ชัน %s)', coalesce(v_cur, 0));
  end if;

  if v_old is null then
    -- แถวแรกของ BU: เขียนได้ทุกส่วน จึงต้องมีครบทั้งสามสิทธิ์
    if not (cp and cl and cm) then
      raise exception 'การบันทึกแผนครั้งแรกของ % ต้องมีสิทธิ์ แก้แผนการผลิต + จัดการภาระงาน + แก้ค่ามาตรฐานการผลิต', p_bu using errcode = '42501';
    end if;
  else
    need := public.plan_state_required(v_old, p_data);
    foreach x in array need loop
      if x = 'plan' and not cp then
        raise exception 'ไม่มีสิทธิ์แก้แผนการผลิต (Batch) ของ %', p_bu using errcode = '42501';
      elsif x = 'master' and not cm then
        raise exception 'ไม่มีสิทธิ์แก้ค่ามาตรฐานการผลิตของ %', p_bu using errcode = '42501';
      elsif x = 'load' and not cl then
        raise exception 'ไม่มีสิทธิ์จัดการภาระงานของ %', p_bu using errcode = '42501';
      elsif x = 'staff_or_load' and not (cs or cl) then
        raise exception 'ไม่มีสิทธิ์แก้รายชื่อเจ้าหน้าที่ของ %', p_bu using errcode = '42501';
      end if;
    end loop;
  end if;

  v_new := coalesce(v_cur, 0) + 1;
  insert into public.plan_state as s (bu, data, version, updated_at, updated_by, updated_name)
    values (p_bu, p_data, v_new, v_now, auth.uid(), v_name)
  on conflict (bu) do update
    set data = excluded.data, version = excluded.version, updated_at = excluded.updated_at,
        updated_by = excluded.updated_by, updated_name = excluded.updated_name;

  insert into public.plan_state_history (bu, version, data, saved_at, saved_by, saved_name)
    values (p_bu, v_new, p_data, v_now, auth.uid(), v_name);
  delete from public.plan_state_history h
   where h.bu = p_bu and h.version <= v_new - 30;

  return query select v_new, v_now, v_name;
end $$;
revoke all on function public.plan_state_save(text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.plan_state_save(text, jsonb, integer) to authenticated;
