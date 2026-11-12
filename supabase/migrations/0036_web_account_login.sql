-- 0036_web_account_login.sql — ทุกคนเข้าระบบด้วย "บัญชีเว็บ" (อีเมล + รหัสผ่าน) เหมือนหน้าหลัก (ผู้ใช้สั่ง 2026-11-12)
--
-- เดิม: เจ้าหน้าที่ใน lab_staff (หน้า Planning/Admin) ถูกสร้างบัญชี Auth ให้เองอัตโนมัติ แล้วเข้า /entry/ /lab/ /production/ ด้วย "เลือกชื่อ + รหัส 6 หลัก"
--       → บัญชีเจ้าหน้าที่ไม่มี Role จึงใช้สิทธิ์ของบัญชีเว็บที่อีเมลเดียวกันไม่ได้ (เช่นหัวหน้าห้องแล็ปตั้งสูตรอาหารไม่ได้)
-- ใหม่: 1) รายชื่อเจ้าหน้าที่ (lab_staff) = รายชื่อคนในแผนเท่านั้น ไม่สร้างบัญชี ไม่มีรหัสพนักงาน — เพิ่ม/แก้ไม่มีผลกับการเข้าระบบ
--       2) คนจะเข้าระบบ/ทำอะไรได้ ต้องให้ Admin สร้างบัญชีเว็บ + กำหนด Role (lab_entry / prod_entry / lab_recipe …) เท่านั้น
--       3) ทุกคนดู/แก้ชื่อที่แสดงของตัวเองได้ (my_profile / my_update_profile); เปลี่ยนรหัสผ่านเองทำฝั่งหน้าเว็บด้วย auth.updateUser
--       4) ลืมรหัสผ่าน = Admin ตั้งรหัสใหม่ให้ในหน้า Admin (admin_set_user_password)
-- ทุกฟังก์ชันใหม่ revoke จาก public/anon/authenticated แล้ว grant เฉพาะที่ต้องใช้ (กฎ GRANT ใน CLAUDE.md) — รันซ้ำได้

begin;

-- ---------- 1) เลิกบัญชีเจ้าหน้าที่ (ชื่อ + รหัส 6 หลัก) ----------
drop trigger if exists lab_staff_account on public.lab_staff;
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and p.proname in ('lab_staff_after_insert', 'lab_staff_ensure_account', 'lab_login_list', 'plan_set_staff_pin') loop
    execute format('drop function %s', r.sig);
  end loop;
end $$;

-- บัญชีสมมติเดิม (…@labstaff.psl.invalid) ปิดไว้ ไม่ลบ (ย้อนกลับได้): ห้ามเข้าระบบ + ตัด session + ปิดโปรไฟล์ + ปลดจากรายชื่อ
update auth.users set banned_until = now() + interval '100 years', updated_at = now()
 where email like '%@labstaff.psl.invalid';
delete from auth.sessions where user_id in (select id from auth.users where email like '%@labstaff.psl.invalid');
update public.profiles set is_active = false
 where user_id in (select id from auth.users where email like '%@labstaff.psl.invalid');
update public.lab_staff set user_id = null, login_email = null where user_id is not null or login_email is not null;

-- ชื่อที่แสดงของบัญชีเว็บที่ยังว่าง = ชื่อในรายชื่อเจ้าหน้าที่ที่อีเมลตรงกัน (ผู้บันทึกในประวัติจะขึ้นเป็นชื่อคน ไม่ใช่อีเมล)
update public.profiles p set display_name = s.name
  from public.lab_staff s join auth.users u on lower(u.email) = s.email
 where p.user_id = u.id and coalesce(btrim(p.display_name), '') = '' and u.email not like '%@labstaff.psl.invalid';

-- ---------- 2) ตัวตน/สิทธิ์มาจากบัญชีเว็บอย่างเดียว ----------
create or replace function public.my_roles_text()
returns text language sql stable security definer set search_path = '' as $$
  select string_agg(r.name, ', ' order by r.name)
    from public.app_user_roles ur join public.app_roles r on r.id = ur.role_id
   where ur.user_id = auth.uid();
$$;

create or replace function public.lab_can_view()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and exists (select 1 from public.profiles p where p.user_id = auth.uid() and coalesce(p.is_active, true));
$$;

create or replace function public.lab_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(p.display_name), ''), u.email)
    from auth.users u
    join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = auth.uid() and lower(u.email) = lower(btrim(p_email))
     and exists (select 1 from public.app_user_roles ur
                   join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
   limit 1;
$$;

create or replace function public.prod_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(p.display_name), ''), u.email)
    from auth.users u
    join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = auth.uid() and lower(u.email) = lower(btrim(p_email))
     and exists (select 1 from public.app_user_roles ur
                   join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'))
   limit 1;
$$;

-- บัญชีเว็บที่ active เข้า /lab/ ได้แบบดูอย่างเดียว (0030); เขียนได้เมื่อมี lab_entry — position = ชื่อ Role ของบัญชี
create or replace function public.lab_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; v_name text; v_write boolean;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email),
         exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
    into v_email, v_name, v_write
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = v_uid;
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์เข้าหน้า LAB — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', public.my_roles_text(), 'staff', false, 'bu', p_bu,
                            'can_write', v_write, 'is_admin', public.has_perm('manage_users', '*'),
                            'can_recipe', public.has_perm('lab_recipe', p_bu));
end $$;

create or replace function public.prod_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email) into v_email, v_name
    from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
   where u.id = v_uid
     and exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                  where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'));
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์กรอกข้อมูล Production — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', public.my_roles_text(), 'staff', false, 'bu', p_bu);
end $$;

-- ---------- 3) โปรไฟล์ของตัวเอง ----------
create or replace function public.my_profile()
returns table (email text, display_name text, "position" text, roles text)
language sql stable security definer set search_path = '' as $$
  select u.email::text, nullif(btrim(p.display_name), ''), null::text, public.my_roles_text()
    from auth.users u join public.profiles p on p.user_id = u.id
   where u.id = auth.uid();
$$;

create or replace function public.my_update_profile(p_display_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v text := btrim(coalesce(p_display_name, '')); v_old text;
begin
  if auth.uid() is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  if v = '' then raise exception 'กรุณากรอกชื่อที่แสดง'; end if;
  if length(v) > 80 then raise exception 'ชื่อที่แสดงยาวเกิน 80 ตัวอักษร'; end if;
  select display_name into v_old from public.profiles where user_id = auth.uid() and coalesce(is_active, true);
  if not found then raise exception 'ไม่พบโปรไฟล์ของบัญชีนี้'; end if;
  update public.profiles set display_name = v where user_id = auth.uid();
  if v is distinct from v_old then
    perform public.admin_log('แก้ไขชื่อที่แสดง (โปรไฟล์ตนเอง)', (select email from auth.users where id = auth.uid()),
                             coalesce(v_old, '—') || ' → ' || v);
  end if;
end $$;

-- ---------- 4) Admin ตั้งรหัสผ่านใหม่ให้ผู้ใช้ (ลืมรหัสผ่าน) ----------
create or replace function public.admin_set_user_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  perform public.admin_assert_manager();
  if p_password is null or length(p_password) < 8 then raise exception 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'; end if;
  if length(p_password) > 72 then raise exception 'รหัสผ่านยาวเกิน 72 ตัวอักษร'; end if;
  select email into v_email from auth.users where id = p_user and email not like '%@labstaff.psl.invalid';
  if v_email is null then raise exception 'ไม่พบผู้ใช้'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user;
  delete from auth.sessions where user_id = p_user;     -- ออกจากระบบทุกเครื่อง ต้องเข้าด้วยรหัสใหม่
  perform public.admin_log('ตั้งรหัสผ่านใหม่', v_email, 'Admin ตั้งรหัสผ่านใหม่ให้ผู้ใช้ (ไม่บันทึกตัวรหัส)');
end $$;

-- ---------- 5) หน้า Planning: "มีบัญชี" = มีบัญชีเว็บที่อีเมลตรงกัน ----------
drop function if exists public.plan_staff_list(text);
create or replace function public.plan_staff_list(p_bu text)
returns table (email text, name text, "position" text, teams text[], is_active boolean, has_account boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.plan_assert_editor(p_bu);
  return query
    select s.email, s.name, s."position", s.teams, s.is_active,
           exists (select 1 from auth.users u join public.profiles p on p.user_id = u.id
                    where lower(u.email) = s.email and u.email not like '%@labstaff.psl.invalid')
      from public.lab_staff s
     where s.bu = p_bu
     order by s.name, s.email;
end $$;

-- ---------- GRANT (ไม่พึ่งค่าเริ่มต้นของ Supabase) ----------
revoke all on function public.my_roles_text() from public, anon, authenticated;
revoke all on function public.lab_can_view() from public, anon, authenticated;
revoke all on function public.lab_resolve_email(text, text) from public, anon, authenticated;
revoke all on function public.prod_resolve_email(text, text) from public, anon, authenticated;
revoke all on function public.lab_whoami(text) from public, anon, authenticated;
revoke all on function public.prod_whoami(text) from public, anon, authenticated;
revoke all on function public.my_profile() from public, anon, authenticated;
revoke all on function public.my_update_profile(text) from public, anon, authenticated;
revoke all on function public.admin_set_user_password(uuid, text) from public, anon, authenticated;
revoke all on function public.plan_staff_list(text) from public, anon, authenticated;
grant execute on function public.lab_can_view() to authenticated;
grant execute on function public.lab_whoami(text) to authenticated;
grant execute on function public.prod_whoami(text) to authenticated;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.my_update_profile(text) to authenticated;
grant execute on function public.admin_set_user_password(uuid, text) to authenticated;
grant execute on function public.plan_staff_list(text) to authenticated;
-- my_roles_text / lab_resolve_email / prod_resolve_email = ฟังก์ชันภายใน (เรียกจากฟังก์ชันอื่น) ไม่ grant ให้ใคร

commit;
