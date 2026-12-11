-- 0026: (1) ชื่อสารที่เป็นสารเดียวกัน (AC/charcoal/Activated charcoal) นับเป็นตัวเดียวตอนเทียบสูตร
--       (2) Admin ลบสูตรอาหารได้ โดยต้องระบุเหตุผล เก็บใน audit_log
--       (3) ลบสูตรทดสอบ M001 (ไม่มีอะไรอ้างถึง)
-- ต้องรันหลัง 0025

-- ---------- (1) คีย์ชื่อสารสำหรับเทียบสูตร ----------
create or replace function public.lab_media_key(p_name text)
returns text language sql immutable set search_path = '' as $$
  select case
    when k in ('ac', 'charcoal', 'activatedcharcoal', 'activatedcharcoal(ac)', 'activatedcarbon', 'ถ่านกัมมันต์', 'ผงถ่านกัมมันต์')
      then 'activatedcharcoal'
    else k end
  from (select lower(regexp_replace(coalesce(p_name, ''), '\s+', '', 'g')) k) s
$$;
revoke all on function public.lab_media_key(text) from public, anon, authenticated;

create or replace function public.lab_media_norm(p_ings jsonb)
returns table (k text, dim text, v numeric) language sql immutable set search_path = '' as $$
  select public.lab_media_key(e->>'name'),
         case e->>'unit' when 'mL/L' then 'mL' else 'g' end,
         sum((e->>'amount')::numeric * case e->>'unit' when 'mg/L' then 0.001 when '%' then 10 else 1 end)
    from jsonb_array_elements(coalesce(p_ings, '[]'::jsonb)) e
   where coalesce(e->>'kind', 'other') not in ('carbon', 'gel')
     and e->>'unit' in ('mg/L', 'g/L', 'mL/L', '%') and (e->>'amount') ~ '^[0-9.]+$'
   group by 1, 2
$$;
revoke all on function public.lab_media_norm(jsonb) from public, anon, authenticated;

-- ---------- (2) Admin ลบสูตรอาหาร ----------
create or replace function public.admin_delete_medium(p_name text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.rnd_media; v_reason text := nullif(btrim(p_reason), ''); n_preps int; n_lots int; n_moves int;
begin
  perform public.admin_assert_manager();
  if v_reason is null then raise exception 'กรุณาระบุเหตุผลที่ลบสูตร'; end if;
  if length(v_reason) > 500 then raise exception 'เหตุผลยาวเกินไป (สูงสุด 500 ตัวอักษร)'; end if;
  perform pg_advisory_xact_lock(hashtext('rnd_media_from_prep'));
  select * into m from public.rnd_media where name = p_name for update;
  if m.name is null then raise exception 'ไม่พบสูตร "%"', p_name; end if;
  select count(*) into n_preps from public.rnd_media_preps where medium = m.name;
  select count(*) into n_lots  from public.rnd_lots  where start_medium = m.name;
  select count(*) into n_moves from public.rnd_moves where medium = m.name;
  if n_preps + n_lots + n_moves > 0 then
    raise exception 'ลบสูตร "%" ไม่ได้ — มีการใช้งานอยู่ (เตรียมอาหาร % ครั้ง · Lot % · ย้ายขั้น %) ต้องลบ/แก้รายการเหล่านั้นก่อน',
      m.name, n_preps, n_lots, n_moves;
  end if;
  delete from public.rnd_media where name = m.name;
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce((select email from auth.users where id = auth.uid()), 'unknown'), 'account', 'lab',
          'ลบสูตรอาหาร', m.name,
          jsonb_build_object('reason', v_reason, 'before', to_jsonb(m))::text);
end $$;
revoke all on function public.admin_delete_medium(text, text) from public, anon;
grant execute on function public.admin_delete_medium(text, text) to authenticated;

-- ให้หน้า LAB รู้ว่าผู้ใช้เป็น Admin (แสดงปุ่มลบสูตร) — ตัวตรวจจริงอยู่ที่ admin_delete_medium
create or replace function public.lab_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); s public.lab_staff%rowtype; v_email text; v_name text; v_write boolean;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select * into s from public.lab_staff
   where user_id = v_uid and bu = p_bu and is_active and 'lab' = any(teams);
  if s.email is not null then
    return jsonb_build_object('email', s.email, 'name', s.name, 'position', s.position, 'teams', to_jsonb(s.teams),
                              'staff', true, 'bu', p_bu, 'can_write', true, 'is_admin', false);
  end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email),
         exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
    into v_email, v_name, v_write
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = v_uid
     and exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm in ('lab_entry', 'lab_view') and rp.bu in (p_bu, '*'));
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์เข้าหน้า LAB — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', null, 'staff', false, 'bu', p_bu,
                            'can_write', v_write, 'is_admin', public.has_perm('manage_users', '*'));
end $$;
revoke all on function public.lab_whoami(text) from public, anon;
grant execute on function public.lab_whoami(text) to authenticated;

-- ---------- (3) ลบสูตรทดสอบ (เฉพาะถ้ายังไม่มีอะไรอ้างถึง) ----------
delete from public.rnd_media m
 where m.code = 'M001' and m.source is null and m.name like '%(ทดสอบ)'
   and not exists (select 1 from public.rnd_media_preps p where p.medium = m.name)
   and not exists (select 1 from public.rnd_lots l where l.start_medium = m.name)
   and not exists (select 1 from public.rnd_moves v where v.medium = m.name);
