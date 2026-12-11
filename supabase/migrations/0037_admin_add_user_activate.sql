-- 0037_admin_add_user_activate.sql — Admin เพิ่มผู้ใช้ที่หน้าเว็บได้เลย + ผู้ใช้ "เปิดใช้ครั้งแรก" ตั้งรหัสผ่านเอง (แบบระบบขอใช้งบประมาณ — Budgeting)
-- (Session Admin, ผู้ใช้สั่ง + อนุมัติเลข 0037 เมื่อ 2026-11-26)
--
-- เดิม (0036): สร้างบัญชีใน Supabase Dashboard แล้ว Admin ตั้งรหัสผ่านให้ (admin_set_user_password) และแจ้งรหัสให้ผู้ใช้
-- ใหม่:  1) Admin กด "+ เพิ่มผู้ใช้" → Edge Function admin-users สร้างบัญชีด้วยรหัสสุ่มที่ไม่มีใครรู้ → สถานะ "รอตั้งรหัสผ่าน"
--        2) ผู้ใช้เปิด /admin/activate.html กรอกอีเมล → ตั้งรหัสผ่านเอง (ทำได้ครั้งเดียว) → เข้าระบบ
--        3) ลืมรหัสผ่าน: Admin กด "รีเซ็ตรหัสผ่าน" → รหัสเดิมใช้ไม่ได้ + ออกจากระบบทุกเครื่อง → ผู้ใช้ตั้งใหม่ที่หน้าเดิม
--        4) ปิดใช้งาน: admin_set_user (ตรวจ Admin คนสุดท้าย + ห้ามปิดบัญชีตัวเอง) แล้ว Edge Function ban ใน Auth ตาม (เข้าระบบไม่ได้จริง)
--        Admin ไม่เห็นและไม่ตั้งรหัสผ่านให้ใคร — admin_set_user_password ถอนสิทธิ์ (ไม่ลบ ย้อนกลับได้ด้วย grant execute ... to authenticated)
-- งานที่ต้องใช้ service_role (สร้างบัญชี / ตั้งรหัส / ban) อยู่ใน supabase/functions/admin-users/index.ts — deploy ใน Dashboard → Edge Functions
-- งานฝั่งฐานข้อมูลของฟังก์ชันนั้น = admin_svc_* (เรียกได้เฉพาะ service_role)
-- กฎ GRANT (CLAUDE.md): ทุกฟังก์ชัน revoke all from public, anon, authenticated ก่อน แล้ว grant เฉพาะที่ต้องใช้ — รันซ้ำได้

begin;

-- ---------- 1) สถานะ "รอตั้งรหัสผ่าน" ----------
-- password_set_at null = Admin เพิ่ม/รีเซ็ตแล้ว เจ้าของยังไม่ได้ตั้งรหัสเอง · บัญชีที่มีอยู่แล้ว (สร้างใน Dashboard มีรหัสผ่าน) = ตั้งแล้ว
-- ค่าเริ่มต้น now(): บัญชีใหม่จาก Dashboard ถือว่าตั้งแล้ว — Edge Function ตั้งเป็น null ต่อทันทีสำหรับบัญชีที่ Admin เพิ่มจากหน้าเว็บ
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'profiles' and column_name = 'password_set_at') then
    alter table public.profiles add column password_set_at timestamptz default now();
    update public.profiles set password_set_at = now();
  end if;
end $$;
alter table public.profiles add column if not exists reset_at timestamptz;
alter table public.profiles add column if not exists created_by uuid;

-- ---------- 2) รายชื่อผู้ใช้ในหน้า Admin: เพิ่ม password_set_at / created_at ----------
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (user_id uuid, email text, display_name text, is_active boolean, last_sign_in_at timestamptz, role_ids uuid[],
               password_set_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert_manager();
  return query
    select u.id, u.email::text, p.display_name, coalesce(p.is_active, true), u.last_sign_in_at,
           coalesce(array_agg(ur.role_id) filter (where ur.role_id is not null), '{}'),
           p.password_set_at, u.created_at
      from auth.users u
      left join public.profiles p on p.user_id = u.id
      left join public.app_user_roles ur on ur.user_id = u.id
     where u.email not like '%@labstaff.psl.invalid'      -- บัญชีเจ้าหน้าที่เดิม (ban แล้วใน 0036)
     group by u.id, u.email, p.display_name, p.is_active, u.last_sign_in_at, p.password_set_at, u.created_at
     order by u.email;
end $$;

-- ---------- 3) admin_set_user: เพิ่มกฎ "ปิดบัญชีของตัวเองไม่ได้" (ที่เหลือเหมือนเดิม) ----------
create or replace function public.admin_set_user(p_user uuid, p_display_name text, p_active boolean, p_role_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text; v_old text; v_new text; v_old_active boolean; v_old_name text; v_parts text[] := '{}';
begin
  perform public.admin_assert_manager();
  select email into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'ไม่พบผู้ใช้'; end if;
  if p_user = auth.uid() and not coalesce(p_active, true) then raise exception 'ปิดบัญชีของตัวเองไม่ได้'; end if;

  select string_agg(r.name, ', ' order by r.name) into v_old
    from public.app_user_roles ur join public.app_roles r on r.id = ur.role_id where ur.user_id = p_user;
  select is_active, display_name into v_old_active, v_old_name from public.profiles where user_id = p_user;

  insert into public.profiles (user_id, role, display_name, is_active)
  values (p_user, null, nullif(btrim(p_display_name), ''), coalesce(p_active, true))
  on conflict (user_id) do update
    set display_name = excluded.display_name, is_active = excluded.is_active;

  delete from public.app_user_roles where user_id = p_user;
  insert into public.app_user_roles (user_id, role_id)
    select p_user, rid from unnest(coalesce(p_role_ids, '{}')) as rid
    where exists (select 1 from public.app_roles r where r.id = rid)
    on conflict do nothing;

  perform public.admin_assert_has_manager();

  select string_agg(r.name, ', ' order by r.name) into v_new
    from public.app_user_roles ur join public.app_roles r on r.id = ur.role_id where ur.user_id = p_user;
  if coalesce(v_old, '') <> coalesce(v_new, '') then
    v_parts := v_parts || ('Role: ' || coalesce(nullif(v_old, ''), '—') || ' → ' || coalesce(nullif(v_new, ''), '—'));
  end if;
  if coalesce(v_old_active, true) <> coalesce(p_active, true) then
    v_parts := v_parts || case when coalesce(p_active, true) then 'เปิดใช้งาน' else 'ปิดใช้งาน' end;
  end if;
  if coalesce(v_old_name, '') <> coalesce(nullif(btrim(p_display_name), ''), '') then
    v_parts := v_parts || ('ชื่อ: ' || coalesce(nullif(v_old_name, ''), '—') || ' → ' || coalesce(nullif(btrim(p_display_name), ''), '—'));
  end if;
  if array_length(v_parts, 1) > 0 then
    perform public.admin_log('แก้ไขผู้ใช้', v_email, array_to_string(v_parts, ' · '));
  end if;
end $$;

-- ---------- 4) เปิดใช้ครั้งแรก (สาธารณะ — /admin/activate.html เรียกก่อนเข้าระบบ) ----------
-- 'not_found' = Admin ยังไม่ได้เพิ่มอีเมลนี้ · 'inactive' = ปิดใช้งาน · 'ready' = ตั้งรหัสผ่านได้ · 'has_password' = ตั้งแล้ว
create or replace function public.admin_activation_status(p_email text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_active boolean; v_set timestamptz; v_found boolean := false;
begin
  select true, coalesce(p.is_active, true), p.password_set_at into v_found, v_active, v_set
    from auth.users u join public.profiles p on p.user_id = u.id
   where lower(u.email) = lower(btrim(coalesce(p_email, ''))) and u.email not like '%@labstaff.psl.invalid';
  if not coalesce(v_found, false) then return 'not_found'; end if;
  if not v_active then return 'inactive'; end if;
  if v_set is null then return 'ready'; end if;
  return 'has_password';
end $$;

-- ---------- 5) ฟังก์ชันของ Edge Function admin-users (เฉพาะ service_role) ----------
create or replace function public.admin_svc_log(p_actor text, p_action text, p_target text, p_detail text)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce(nullif(p_actor, ''), 'unknown'), 'account', 'access', p_action, p_target, p_detail);
$$;

-- หลังสร้างบัญชีใน Auth: โปรไฟล์ "รอตั้งรหัสผ่าน" + Role + ประวัติ
create or replace function public.admin_svc_after_create(p_user uuid, p_display_name text, p_role_ids uuid[], p_actor_id uuid, p_actor text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; v_roles text;
begin
  select email into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'ไม่พบผู้ใช้'; end if;
  insert into public.profiles (user_id, role, display_name, is_active, password_set_at, created_by)
  values (p_user, null, nullif(btrim(p_display_name), ''), true, null, p_actor_id)
  on conflict (user_id) do update
    set display_name = excluded.display_name, is_active = true, password_set_at = null, created_by = excluded.created_by;
  insert into public.app_user_roles (user_id, role_id)
    select p_user, rid from unnest(coalesce(p_role_ids, '{}')) as rid
     where exists (select 1 from public.app_roles r where r.id = rid)
    on conflict do nothing;
  select string_agg(r.name, ', ' order by r.name) into v_roles
    from public.app_user_roles ur join public.app_roles r on r.id = ur.role_id where ur.user_id = p_user;
  perform public.admin_svc_log(p_actor, 'เพิ่มผู้ใช้', v_email,
    concat_ws(' · ', 'ชื่อ: ' || nullif(btrim(p_display_name), ''), 'Role: ' || coalesce(v_roles, '—'), 'รอเจ้าของตั้งรหัสผ่าน'));
end $$;

-- หลังล้างรหัสผ่านใน Auth: กลับเป็น "รอตั้งรหัสผ่าน" + ออกจากระบบทุกเครื่อง + ประวัติ
create or replace function public.admin_svc_after_reset(p_user uuid, p_actor text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select email into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'ไม่พบผู้ใช้'; end if;
  update public.profiles set password_set_at = null, reset_at = now() where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
  perform public.admin_svc_log(p_actor, 'รีเซ็ตรหัสผ่าน', v_email, 'ล้างรหัสผ่านเดิม — รอเจ้าของตั้งรหัสผ่านใหม่ (เปิดใช้ครั้งแรก)');
end $$;

-- เปิดใช้ครั้งแรก: จองสิทธิ์ตั้งรหัสผ่านแบบอะตอมมิก (ได้ครั้งเดียว) — คืน user_id หรือ error ที่บอกสาเหตุ
create or replace function public.admin_svc_claim_activation(p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_active boolean; v_claimed uuid;
begin
  select u.id, coalesce(p.is_active, true) into v_user, v_active
    from auth.users u join public.profiles p on p.user_id = u.id
   where lower(u.email) = lower(btrim(coalesce(p_email, ''))) and u.email not like '%@labstaff.psl.invalid';
  if v_user is null then raise exception 'ไม่พบอีเมลนี้ในระบบ — ให้ผู้ดูแลระบบเพิ่มอีเมลของคุณก่อน' using errcode = 'P0002'; end if;
  if not v_active then raise exception 'บัญชีนี้ถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' using errcode = '42501'; end if;
  update public.profiles set password_set_at = now() where user_id = v_user and password_set_at is null returning user_id into v_claimed;
  if v_claimed is null then
    raise exception 'บัญชีนี้ตั้งรหัสผ่านแล้ว — เข้าสู่ระบบได้เลย หรือให้ผู้ดูแลระบบรีเซ็ตถ้าจำรหัสไม่ได้' using errcode = '23505';
  end if;
  return v_user;
end $$;

-- ตั้งรหัสใน Auth ไม่สำเร็จ → คืนสถานะให้ลองใหม่ได้ / สำเร็จ → ประวัติ
create or replace function public.admin_svc_finish_activation(p_user uuid, p_ok boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select email into v_email from auth.users where id = p_user;
  if p_ok then
    perform public.admin_svc_log(v_email, 'เปิดใช้บัญชี', v_email, 'เจ้าของบัญชีตั้งรหัสผ่านเอง');
  else
    update public.profiles set password_set_at = null where user_id = p_user;
  end if;
end $$;

-- สถานะเปิด/ปิดใช้งานในโปรไฟล์ (ให้ Edge Function ban/ปลด ban ใน Auth ตาม) — null = ไม่พบ
create or replace function public.admin_svc_profile_active(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(is_active, true) from public.profiles where user_id = p_user;
$$;

-- ---------- 6) GRANT ----------
revoke all on function public.admin_list_users()                                      from public, anon, authenticated;
revoke all on function public.admin_set_user(uuid, text, boolean, uuid[])             from public, anon, authenticated;
revoke all on function public.admin_activation_status(text)                           from public, anon, authenticated;
revoke all on function public.admin_svc_log(text, text, text, text)                   from public, anon, authenticated;
revoke all on function public.admin_svc_after_create(uuid, text, uuid[], uuid, text)  from public, anon, authenticated;
revoke all on function public.admin_svc_after_reset(uuid, text)                       from public, anon, authenticated;
revoke all on function public.admin_svc_claim_activation(text)                        from public, anon, authenticated;
revoke all on function public.admin_svc_finish_activation(uuid, boolean)              from public, anon, authenticated;
revoke all on function public.admin_svc_profile_active(uuid)                          from public, anon, authenticated;
-- Admin ไม่ตั้งรหัสผ่านให้ผู้ใช้แล้ว (0036) — ถอนสิทธิ์ ไม่ลบฟังก์ชัน
revoke all on function public.admin_set_user_password(uuid, text)                     from public, anon, authenticated;

grant execute on function public.admin_list_users()                                   to authenticated;   -- ตรวจ manage_users ข้างใน
grant execute on function public.admin_set_user(uuid, text, boolean, uuid[])          to authenticated;
grant execute on function public.admin_activation_status(text)                        to anon, authenticated;
grant execute on function public.admin_svc_log(text, text, text, text)                to service_role;
grant execute on function public.admin_svc_after_create(uuid, text, uuid[], uuid, text) to service_role;
grant execute on function public.admin_svc_after_reset(uuid, text)                    to service_role;
grant execute on function public.admin_svc_claim_activation(text)                     to service_role;
grant execute on function public.admin_svc_finish_activation(uuid, boolean)           to service_role;
grant execute on function public.admin_svc_profile_active(uuid)                       to service_role;

commit;

-- ตรวจหลังรัน (ทุกค่าต้องเป็น false ยกเว้นคอลัมน์สุดท้าย = true):
-- select has_function_privilege('anon','public.admin_list_users()','execute'),
--        has_function_privilege('authenticated','public.admin_svc_claim_activation(text)','execute'),
--        has_function_privilege('anon','public.admin_svc_after_create(uuid,text,uuid[],uuid,text)','execute'),
--        has_function_privilege('authenticated','public.admin_set_user_password(uuid,text)','execute'),
--        has_function_privilege('anon','public.admin_activation_status(text)','execute');
