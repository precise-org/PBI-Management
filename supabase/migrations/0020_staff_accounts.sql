-- 0020_staff_accounts.sql — เจ้าหน้าที่ LAB/Production เข้าด้วยบัญชี (เลือกชื่อ + รหัส 6 หลัก) แทนอีเมลอย่างเดียว
-- ส่วนที่ 1 (เพิ่มอย่างเดียว — ไม่กระทบหน้าเว็บเวอร์ชันเดิม): ส่วนที่ปิดช่องทางอีเมลอย่างเดียวอยู่ใน 0021_require_login.sql
--
-- แนวคิด: เจ้าหน้าที่แต่ละคนใน lab_staff มีบัญชี Supabase Auth ของตัวเอง (สร้างจาก SQL ไม่ต้องใช้ Dashboard)
--   - อีเมลที่ใช้ล็อกอินเป็นอีเมลสมมติ (staff-xxxxxxxx@labstaff.psl.invalid) — อีเมลจริงใน lab_staff ไม่ถูกเปิดให้คนที่ยังไม่เข้าระบบเห็น
--   - รหัสผ่าน = รหัสพนักงาน 6 หลักที่ Admin ตั้งให้ (admin_set_staff_pin) เก็บเป็น bcrypt hash ใน auth.users เหมือนบัญชีอื่น
--   - ช่วงทดสอบ: ทุกคนตั้งต้นเป็น 123456 (DEFAULT_PIN ในฟังก์ชัน lab_staff_ensure_account) — ตอนเริ่มใช้จริงให้ Admin ตั้งรหัสพนักงานรายคน
--     แล้วเปลี่ยน DEFAULT_PIN เป็น null (บัญชีใหม่จะสร้างด้วยรหัสสุ่มที่ใช้ไม่ได้จนกว่า Admin จะตั้งรหัส)
-- รันซ้ำได้

-- ---------- ตาราง ----------
alter table public.lab_staff add column if not exists user_id     uuid references auth.users(id) on delete set null;
alter table public.lab_staff add column if not exists login_email text;
create unique index if not exists lab_staff_user_uq  on public.lab_staff (user_id)     where user_id is not null;
create unique index if not exists lab_staff_login_uq on public.lab_staff (login_email) where login_email is not null;

-- ---------- สร้างบัญชี/ตั้งรหัสของเจ้าหน้าที่ (ภายในเท่านั้น) ----------
-- p_pin = null → ใช้รหัสตั้งต้นช่วงทดสอบ (123456) เฉพาะตอนสร้างบัญชีใหม่; บัญชีที่มีอยู่แล้วไม่ถูกแตะ
create or replace function public.lab_staff_ensure_account(p_email text, p_pin text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  DEFAULT_PIN constant text := '123456';   -- ช่วงทดสอบ — ตอนใช้จริงเปลี่ยนเป็น null
  s public.lab_staff%rowtype;
  v_uid uuid; v_login text; v_pin text;
begin
  select * into s from public.lab_staff where email = lower(btrim(p_email));
  if s.email is null then raise exception 'ไม่พบเจ้าหน้าที่'; end if;
  if p_pin is not null and p_pin !~ '^[0-9]{6}$' then raise exception 'รหัสพนักงานต้องเป็นตัวเลข 6 หลัก'; end if;

  if s.user_id is not null and exists (select 1 from auth.users where id = s.user_id) then
    v_uid := s.user_id;
  else
    v_uid := gen_random_uuid();
    v_login := coalesce(s.login_email, 'staff-' || substr(replace(v_uid::text, '-', ''), 1, 8) || '@labstaff.psl.invalid');
    v_pin := coalesce(p_pin, DEFAULT_PIN, substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change, email_change_token_new,
                            email_change_token_current, phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_login,
            extensions.crypt(v_pin, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('staff', true), now(), now(),
            '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text, 'email',
            jsonb_build_object('sub', v_uid::text, 'email', v_login, 'email_verified', true), now(), now(), now());
    update public.lab_staff set user_id = v_uid, login_email = v_login, updated_at = now() where email = s.email;
    return v_uid;
  end if;

  if p_pin is not null then
    update auth.users set encrypted_password = extensions.crypt(p_pin, extensions.gen_salt('bf')), updated_at = now()
     where id = v_uid;
  end if;
  return v_uid;
end $$;
revoke all on function public.lab_staff_ensure_account(text, text) from public, anon, authenticated;

-- เพิ่มรายชื่อเจ้าหน้าที่ (จากหน้า Admin หรือ SQL) → สร้างบัญชีให้อัตโนมัติ
create or replace function public.lab_staff_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.lab_staff_ensure_account(new.email, null);
  return null;
end $$;
revoke all on function public.lab_staff_after_insert() from public, anon, authenticated;
drop trigger if exists lab_staff_account on public.lab_staff;
create trigger lab_staff_account after insert on public.lab_staff
  for each row execute function public.lab_staff_after_insert();

-- Admin ตั้ง/เปลี่ยนรหัสพนักงาน (ไม่เก็บรหัสไว้ที่ใดนอกจาก hash, audit_log ไม่บันทึกตัวรหัส)
create or replace function public.admin_set_staff_pin(p_email text, p_pin text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_assert_manager();
  if p_pin is null or p_pin !~ '^[0-9]{6}$' then raise exception 'รหัสพนักงานต้องเป็นตัวเลข 6 หลัก'; end if;
  perform public.lab_staff_ensure_account(p_email, p_pin);
  perform public.admin_log('ตั้งรหัสพนักงาน', lower(btrim(p_email)), 'เปลี่ยนรหัสเข้าระบบ (ไม่บันทึกตัวรหัส)');
end $$;
revoke all on function public.admin_set_staff_pin(text, text) from public, anon;
grant execute on function public.admin_set_staff_pin(text, text) to authenticated;

-- ---------- หน้า login: รายชื่อให้เลือก (เปิดให้ทุกคนที่เปิดหน้าเว็บเรียกได้ — ไม่คืนอีเมลจริง) ----------
-- p_team = 'lab' | 'prod' | null (ทุกทีม)
create or replace function public.lab_login_list(p_bu text default 'BU102', p_team text default null)
returns table (name text, login_email text) language sql stable security definer set search_path = '' as $$
  select s.name, s.login_email
    from public.lab_staff s
   where s.is_active and s.bu = p_bu and s.user_id is not null and s.login_email is not null
     and (p_team is null or p_team = any(s.teams))
   order by s.name;
$$;
revoke all on function public.lab_login_list(text, text) from public;
grant execute on function public.lab_login_list(text, text) to anon, authenticated;

-- ---------- ตัวตนของผู้ที่เข้าระบบอยู่ (แทน lab_check_email / prod_check_email ที่รับอีเมลจากหน้าเว็บ) ----------
create or replace function public.lab_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; v_name text; v_write boolean;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select s.email, s.name into v_email, v_name from public.lab_staff s
   where s.user_id = v_uid and s.bu = p_bu and s.is_active and 'lab' = any(s.teams);
  if v_email is not null then
    return jsonb_build_object('email', v_email, 'name', v_name, 'bu', p_bu, 'can_write', true);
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
  return jsonb_build_object('email', v_email, 'name', v_name, 'bu', p_bu, 'can_write', v_write);
end $$;
revoke all on function public.lab_whoami(text) from public, anon;
grant execute on function public.lab_whoami(text) to authenticated;

create or replace function public.prod_whoami(p_bu text default 'BU102')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; v_name text;
begin
  if v_uid is null then raise exception 'ยังไม่ได้เข้าสู่ระบบ'; end if;
  select s.email, s.name into v_email, v_name from public.lab_staff s
   where s.user_id = v_uid and s.bu = p_bu and s.is_active and 'prod' = any(s.teams);
  if v_email is null then
    select lower(u.email), coalesce(nullif(btrim(p.display_name), ''), u.email) into v_email, v_name
      from auth.users u join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
     where u.id = v_uid
       and exists (select 1 from public.app_user_roles ur join public.app_role_perms rp on rp.role_id = ur.role_id
                    where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'));
  end if;
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์กรอกข้อมูล Production — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'bu', p_bu);
end $$;
revoke all on function public.prod_whoami(text) from public, anon;
grant execute on function public.prod_whoami(text) to authenticated;

-- บัญชีสมมติของเจ้าหน้าที่ไม่ต้องโผล่ในรายการ "ผู้ใช้" ของหน้า Admin (จัดการที่เมนูเจ้าหน้าที่แทน)
create or replace function public.admin_list_users()
returns table (user_id uuid, email text, display_name text, is_active boolean, last_sign_in_at timestamptz, role_ids uuid[])
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert_manager();
  return query
    select u.id, u.email::text, p.display_name, coalesce(p.is_active, true), u.last_sign_in_at,
           coalesce(array_agg(ur.role_id) filter (where ur.role_id is not null), '{}')
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    left join public.app_user_roles ur on ur.user_id = u.id
    where not exists (select 1 from public.lab_staff s where s.user_id = u.id)
    group by u.id, u.email, p.display_name, p.is_active, u.last_sign_in_at
    order by u.email;
end $$;

-- ---------- สร้างบัญชีให้เจ้าหน้าที่ที่มีอยู่แล้ว ----------
do $$ declare r record; begin
  for r in select email from public.lab_staff where user_id is null loop
    perform public.lab_staff_ensure_account(r.email, null);
  end loop;
end $$;
