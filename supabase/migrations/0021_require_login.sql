-- 0021_require_login.sql — ปิดช่องทาง "รู้อีเมลก็บันทึกแทนได้" (ส่วนที่ 2 ต่อจาก 0020_staff_accounts.sql)
-- รันพร้อมกับตอนนำหน้าเว็บเวอร์ชันล็อกอินขึ้น `pages` — หน้าเว็บเวอร์ชันเดิมที่ส่งอีเมลอย่างเดียวจะใช้ไม่ได้หลังรันไฟล์นี้
--
-- RPC เขียนทุกตัวของ LAB/Production ยังรับ p_email เหมือนเดิม (เพื่อไม่ต้องแก้ทุกฟังก์ชัน) แต่ตอนนี้อีเมลนั้น
-- "ต้องเป็นของผู้ที่เข้าระบบอยู่จริง" (ตรวจกับ auth.uid()) — ส่งอีเมลของคนอื่นมาก็ไม่ผ่าน → audit_log บันทึกผู้ทำถูกต้องเสมอ
-- รันซ้ำได้

create or replace function public.lab_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.name from public.lab_staff s
      where s.user_id = auth.uid() and s.email = lower(btrim(p_email)) and s.bu = p_bu and s.is_active and 'lab' = any(s.teams)),
    (select coalesce(nullif(btrim(p.display_name), ''), u.email)
       from auth.users u
       join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
      where u.id = auth.uid() and lower(u.email) = lower(btrim(p_email))
        and exists (select 1 from public.app_user_roles ur
                      join public.app_role_perms rp on rp.role_id = ur.role_id
                     where ur.user_id = u.id and rp.perm = 'lab_entry' and rp.bu in (p_bu, '*'))
      limit 1));
$$;

create or replace function public.lab_viewer_name(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select (select coalesce(nullif(btrim(p.display_name), ''), u.email)
            from auth.users u
            join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
           where u.id = auth.uid() and lower(u.email) = lower(btrim(p_email))
             and exists (select 1 from public.app_user_roles ur
                           join public.app_role_perms rp on rp.role_id = ur.role_id
                          where ur.user_id = u.id and rp.perm in ('lab_view', 'lab_entry') and rp.bu in (p_bu, '*'))
           limit 1);
$$;

create or replace function public.prod_resolve_email(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.name from public.lab_staff s
      where s.user_id = auth.uid() and s.email = lower(btrim(p_email)) and s.bu = p_bu and s.is_active and 'prod' = any(s.teams)),
    (select coalesce(nullif(btrim(p.display_name), ''), u.email)
       from auth.users u
       join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
      where u.id = auth.uid() and lower(u.email) = lower(btrim(p_email))
        and exists (select 1 from public.app_user_roles ur
                      join public.app_role_perms rp on rp.role_id = ur.role_id
                     where ur.user_id = u.id and rp.perm = 'prod_entry' and rp.bu in (p_bu, '*'))
      limit 1));
$$;

-- RPC ของ LAB/Production: เหลือสิทธิ์เรียกเฉพาะผู้ที่เข้าระบบแล้ว (anon เรียกไม่ได้เลย) — ยกเว้นรายชื่อหน้า login
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and (p.proname like 'lab\_%' or p.proname like 'prod\_%')
              and p.proname not in ('lab_login_list', 'lab_staff_ensure_account', 'lab_staff_after_insert',
                                    'lab_position_balance', 'lab_lot_balance', 'lab_assert_action', 'lab_auto_close',
                                    'lab_resolve_email', 'prod_resolve_email', 'lab_viewer_name') loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;
