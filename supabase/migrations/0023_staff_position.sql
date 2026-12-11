-- 0023_staff_position.sql — ตำแหน่งของเจ้าหน้าที่ (แสดงใต้ชื่อในหน้า login และในปุ่มผู้ใช้มุมขวาบน — ผู้ใช้แนบภาพ 2026-10-20)
-- Admin กรอกในฟอร์มเจ้าหน้าที่ (RPC admin_set_staff_position) — ว่าง = หน้าเว็บแสดงชื่อทีมแทน
-- รันซ้ำได้

alter table public.lab_staff add column if not exists "position" text;

create or replace function public.admin_set_staff_position(p_email text, p_position text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text; v_new text := nullif(btrim(coalesce(p_position, '')), '');
begin
  perform public.admin_assert_manager();
  if length(v_new) > 80 then raise exception 'ตำแหน่งยาวเกิน 80 ตัวอักษร'; end if;
  select "position" into v_old from public.lab_staff where email = lower(btrim(p_email));
  if not found then raise exception 'ไม่พบเจ้าหน้าที่'; end if;
  if v_old is not distinct from v_new then return; end if;
  update public.lab_staff set "position" = v_new, updated_at = now() where email = lower(btrim(p_email));
  perform public.admin_log('แก้ไขเจ้าหน้าที่', lower(btrim(p_email)),
    'ตำแหน่ง: ' || coalesce(v_old, '—') || ' → ' || coalesce(v_new, '—'));
end $$;
revoke all on function public.admin_set_staff_position(text, text) from public, anon;
grant execute on function public.admin_set_staff_position(text, text) to authenticated;

-- หน้า login: รายชื่อ + ตำแหน่ง + ทีม (ไม่คืนอีเมลจริง)
drop function if exists public.lab_login_list(text, text);
create function public.lab_login_list(p_bu text default 'BU102', p_team text default null)
returns table (name text, "position" text, teams text[], login_email text) language sql stable security definer set search_path = '' as $$
  select s.name, s."position", s.teams, s.login_email
    from public.lab_staff s
   where s.is_active and s.bu = p_bu and s.user_id is not null and s.login_email is not null
     and (p_team is null or p_team = any(s.teams))
   order by s.name;
$$;
revoke all on function public.lab_login_list(text, text) from public;
grant execute on function public.lab_login_list(text, text) to anon, authenticated;

-- ตัวตนของผู้ที่เข้าระบบ: เพิ่ม position / staff / teams
create or replace function public.lab_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); s public.lab_staff%rowtype; v_email text; v_name text; v_write boolean;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select * into s from public.lab_staff
   where user_id = v_uid and bu = p_bu and is_active and 'lab' = any(teams);
  if s.email is not null then
    return jsonb_build_object('email', s.email, 'name', s.name, 'position', s.position, 'teams', to_jsonb(s.teams),
                              'staff', true, 'bu', p_bu, 'can_write', true);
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
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', null, 'staff', false, 'bu', p_bu, 'can_write', v_write);
end $$;
revoke all on function public.lab_whoami(text) from public, anon;
grant execute on function public.lab_whoami(text) to authenticated;

create or replace function public.prod_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); s public.lab_staff%rowtype; v_email text; v_name text;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select * into s from public.lab_staff
   where user_id = v_uid and bu = p_bu and is_active and 'prod' = any(teams);
  if s.email is not null then
    return jsonb_build_object('email', s.email, 'name', s.name, 'position', s.position, 'teams', to_jsonb(s.teams),
                              'staff', true, 'bu', p_bu);
  end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email) into v_email, v_name
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = v_uid
     and exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'));
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์กรอกข้อมูล Production — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', null, 'staff', false, 'bu', p_bu);
end $$;
revoke all on function public.prod_whoami(text) from public, anon;
grant execute on function public.prod_whoami(text) to authenticated;
