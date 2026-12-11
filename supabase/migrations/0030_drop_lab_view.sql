-- 0030_drop_lab_view.sql — เลิกใช้สิทธิ์ "ดูข้อมูล LAB" (lab_view): บัญชีเว็บทุกบัญชีที่ active ดูหน้า /lab/ ได้
-- (ผู้ใช้สั่ง 2026-11-05 ผ่าน Session Admin) — รันซ้ำได้
--
-- ส่วนที่ 1 (Session กรอกข้อมูล): lab_whoami / lab_viewer_name / lab_check_email
--   - บัญชีเว็บ = แถว profiles ที่ is_active (ไม่ต้องมี Role ใด) → เข้า /lab/ ได้ ดูอย่างเดียว
--   - can_write ยังคิดจาก lab_entry ของ BU นั้น (หรือ '*') เหมือนเดิม
--   - เจ้าหน้าที่ (ชื่อ + รหัส) ไม่เปลี่ยน: ต้องอยู่ทีม 'lab' — บัญชีที่ผูกกับแถว lab_staff
--     ไม่นับเป็น "บัญชีเว็บ" (handle_new_user สร้างแถว profiles ให้ทุกบัญชี Auth รวมบัญชีเจ้าหน้าที่ด้วย
--     ถ้าไม่กันไว้ เจ้าหน้าที่ทีม Production อย่างเดียวจะเข้าหน้า LAB ได้)
--   - คงเงื่อนไข auth.uid() = เจ้าของอีเมล จาก 0021
--   - lab_resolve_email (ใช้ตรวจสิทธิ์เขียนของ RPC lab_* ทุกตัว) ไม่แตะ
-- ส่วนที่ 2 (Session Admin อนุญาตให้รวมไว้ท้ายไฟล์นี้): ลบแถว lab_view, check constraint, admin_perm_label
--
-- กฎ GRANT (CLAUDE.md): revoke all from public, anon, authenticated ก่อน แล้ว grant เฉพาะที่ต้องใช้

-- ---------- 1) ฟังก์ชันหน้า LAB ----------
create or replace function public.lab_viewer_name(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select (select coalesce(nullif(btrim(p.display_name), ''), u.email)
            from auth.users u
            join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
           where u.id = auth.uid() and lower(u.email) = lower(btrim(p_email))
             and not exists (select 1 from public.lab_staff s where s.user_id = u.id)
           limit 1);
$$;
revoke all on function public.lab_viewer_name(text, text) from public, anon, authenticated;

create or replace function public.lab_check_email(p_email text, p_bu text default 'BU102')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_view text;
begin
  if p_email is null or lower(btrim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'รูปแบบอีเมลไม่ถูกต้อง';
  end if;
  v_name := public.lab_resolve_email(p_email, p_bu);
  if v_name is not null then
    return jsonb_build_object('email', lower(btrim(p_email)), 'name', v_name, 'bu', p_bu, 'can_write', true);
  end if;
  v_view := public.lab_viewer_name(p_email, p_bu);
  if v_view is null then
    raise exception 'อีเมลนี้ยังไม่มีสิทธิ์เข้าหน้า LAB — ติดต่อผู้ดูแลระบบ';
  end if;
  return jsonb_build_object('email', lower(btrim(p_email)), 'name', v_view, 'bu', p_bu, 'can_write', false);
end;
$$;
revoke all on function public.lab_check_email(text, text) from public, anon, authenticated;
grant execute on function public.lab_check_email(text, text) to authenticated;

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
     and not exists (select 1 from public.lab_staff x where x.user_id = u.id);
  if v_email is null then raise exception 'บัญชีนี้ยังไม่มีสิทธิ์เข้าหน้า LAB — ติดต่อผู้ดูแลระบบ'; end if;
  return jsonb_build_object('email', v_email, 'name', v_name, 'position', null, 'staff', false, 'bu', p_bu,
                            'can_write', v_write, 'is_admin', public.has_perm('manage_users', '*'));
end $$;
revoke all on function public.lab_whoami(text) from public, anon, authenticated;
grant execute on function public.lab_whoami(text) to authenticated;

-- ---------- 2) ส่วนของ Session Admin: ลบสิทธิ์ lab_view ----------
-- (สำรอง app_role_perms ก่อนรันไว้ใน scratchpad live-0030/ — ก่อนรัน มี lab_view 4 แถว BU102:
--  Admin, Business 102, Management, ผู้จัดการแผน)
delete from public.app_role_perms where perm = 'lab_view';

do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.app_role_perms'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%org_edit%' loop
    execute format('alter table public.app_role_perms drop constraint %I', c);
  end loop;
end $$;
alter table public.app_role_perms add constraint app_role_perms_perm_check
  check (perm in ('org_edit','process_edit','lab_entry','prod_entry','plan_edit','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'plan_edit' then 'แก้แผนการผลิต / จัดการเจ้าหน้าที่'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- ตรวจหลังรัน:
-- select has_function_privilege('anon','public.lab_whoami(text)','execute'),            -- false
--        has_function_privilege('authenticated','public.lab_whoami(text)','execute'),   -- true
--        has_function_privilege('anon','public.lab_check_email(text,text)','execute'),  -- false
--        has_function_privilege('authenticated','public.lab_check_email(text,text)','execute'), -- true
--        has_function_privilege('authenticated','public.lab_viewer_name(text,text)','execute'), -- false
--        has_function_privilege('authenticated','public.admin_perm_label(text,text)','execute'); -- false
-- select count(*) from public.app_role_perms where perm = 'lab_view';  -- 0
