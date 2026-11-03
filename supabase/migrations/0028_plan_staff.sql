-- 0028_plan_staff.sql — ย้ายการจัดการเจ้าหน้าที่ LAB/Production จากหน้า Admin ไปหน้า Planning (BU102/planning.html)
-- ส่วนที่ 1–2 (เพิ่มอย่างเดียว — หน้า Admin เดิมยังใช้ admin_* ได้จนกว่าหน้า Planning จะเรียก plan_* ได้จริง)
-- ส่วนที่ 3 (ถอนสิทธิ์ admin_save_lab_staff / admin_set_staff_pin / admin_set_staff_position) อยู่ใน 0029 — รันหลังหน้า Planning ใช้ RPC ชุดนี้แล้ว
-- รันซ้ำได้
--
-- กฎ GRANT (CLAUDE.md): ทุกฟังก์ชัน revoke from public, anon, authenticated ก่อน แล้ว grant เฉพาะ authenticated;
-- plan_* ตรวจ has_perm('plan_edit', p_bu) ข้างใน

-- ---------- 1) สิทธิ์ plan_edit (แยกราย BU) ----------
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
  check (perm in ('org_edit','process_edit','lab_entry','lab_view','prod_entry','plan_edit','manage_users'));

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB' when 'lab_view' then 'ดูข้อมูล LAB'
    when 'prod_entry' then 'กรอกข้อมูล Production'
    when 'plan_edit' then 'แก้แผนการผลิต / จัดการเจ้าหน้าที่'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;

-- Role ตั้งต้น "ผู้จัดการแผน" (plan_edit ของ BU102) — มีอยู่แล้วจะไม่แตะ
do $$
declare v_id uuid;
begin
  select id into v_id from public.app_roles where name = 'ผู้จัดการแผน';
  if v_id is null then
    insert into public.app_roles (name) values ('ผู้จัดการแผน') returning id into v_id;
  end if;
  insert into public.app_role_perms (role_id, perm, bu) values (v_id, 'plan_edit', 'BU102')
  on conflict do nothing;
end $$;

-- ---------- 2) RPC จัดการเจ้าหน้าที่ ----------
create or replace function public.plan_assert_editor(p_bu text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_bu is null or not public.has_perm('plan_edit', p_bu) then
    raise exception 'ไม่มีสิทธิ์จัดการเจ้าหน้าที่ของ %', coalesce(p_bu, '-') using errcode = '42501';
  end if;
end $$;
revoke all on function public.plan_assert_editor(text) from public, anon, authenticated;

create or replace function public.plan_staff_list(p_bu text)
returns table (email text, name text, "position" text, teams text[], is_active boolean, has_account boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.plan_assert_editor(p_bu);
  return query
    select s.email, s.name, s."position", s.teams, s.is_active,
           (s.user_id is not null and exists (select 1 from auth.users u where u.id = s.user_id))
      from public.lab_staff s
     where s.bu = p_bu
     order by s.name, s.email;
end $$;
revoke all on function public.plan_staff_list(text) from public, anon, authenticated;
grant execute on function public.plan_staff_list(text) to authenticated;

create or replace function public.plan_save_staff(p_bu text, p_old_email text, p_email text, p_name text,
                                                  p_position text, p_teams text[], p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name  text := btrim(coalesce(p_name, ''));
  v_pos   text := nullif(btrim(coalesce(p_position, '')), '');
  v_teams text[]; v_old public.lab_staff%rowtype; v_parts text[] := '{}';
begin
  perform public.plan_assert_editor(p_bu);
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'รูปแบบอีเมลไม่ถูกต้อง'; end if;
  if v_name = '' then raise exception 'กรุณากรอกชื่อ'; end if;
  if length(v_pos) > 80 then raise exception 'ตำแหน่งยาวเกิน 80 ตัวอักษร'; end if;
  if p_teams is not null then
    select coalesce(array_agg(t order by t), '{}') into v_teams from (select distinct t from unnest(p_teams) t) x;
    if cardinality(v_teams) = 0 then raise exception 'เลือกทีมอย่างน้อย 1 ทีม'; end if;
    if not (v_teams <@ array['lab','prod']::text[]) then raise exception 'ทีมไม่ถูกต้อง'; end if;
  end if;

  if p_old_email is null then
    if exists (select 1 from public.lab_staff where email = v_email) then raise exception 'มีอีเมลนี้ในรายชื่อแล้ว'; end if;
    v_teams := coalesce(v_teams, '{lab}');
    -- trigger lab_staff_account สร้างบัญชีเข้าระบบให้อัตโนมัติ (รหัสตั้งต้นช่วงทดสอบ — ตั้งรหัสจริงด้วย plan_set_staff_pin)
    insert into public.lab_staff (email, name, bu, is_active, teams, "position")
    values (v_email, v_name, p_bu, coalesce(p_active, true), v_teams, v_pos);
    perform public.admin_log('เพิ่มเจ้าหน้าที่', v_email,
      v_name || ' · ' || p_bu || ' · ทีม ' ||
      array_to_string(array(select case t when 'lab' then 'LAB' else 'Production' end from unnest(v_teams) t), '/') ||
      coalesce(' · ตำแหน่ง ' || v_pos, '') || ' (จากหน้า Planning)');
  else
    select * into v_old from public.lab_staff where email = lower(btrim(p_old_email)) and bu = p_bu;
    if v_old.email is null then raise exception 'ไม่พบเจ้าหน้าที่ใน % ', p_bu; end if;
    if v_email <> v_old.email and exists (select 1 from public.lab_staff where email = v_email) then
      raise exception 'มีอีเมลนี้ในรายชื่อแล้ว';
    end if;
    v_teams := coalesce(v_teams, v_old.teams);
    update public.lab_staff
       set email = v_email, name = v_name, "position" = v_pos,
           is_active = coalesce(p_active, v_old.is_active), teams = v_teams, updated_at = now()
     where email = v_old.email;
    if v_email <> v_old.email then v_parts := v_parts || ('อีเมล: ' || v_old.email || ' → ' || v_email); end if;
    if v_name <> v_old.name then v_parts := v_parts || ('ชื่อ: ' || v_old.name || ' → ' || v_name); end if;
    if v_pos is distinct from v_old."position" then
      v_parts := v_parts || ('ตำแหน่ง: ' || coalesce(v_old."position", '—') || ' → ' || coalesce(v_pos, '—'));
    end if;
    if v_teams is distinct from v_old.teams then
      v_parts := v_parts || ('ทีม: ' ||
        array_to_string(array(select case t when 'lab' then 'LAB' else 'Production' end from unnest(v_old.teams) t), '/') || ' → ' ||
        array_to_string(array(select case t when 'lab' then 'LAB' else 'Production' end from unnest(v_teams) t), '/'));
    end if;
    if coalesce(p_active, v_old.is_active) <> v_old.is_active then
      v_parts := v_parts || case when p_active then 'เปิดใช้งาน' else 'ปิดใช้งาน' end;
    end if;
    if array_length(v_parts, 1) > 0 then
      perform public.admin_log('แก้ไขเจ้าหน้าที่', v_email, array_to_string(v_parts, ' · ') || ' (จากหน้า Planning)');
    end if;
  end if;
end $$;
revoke all on function public.plan_save_staff(text, text, text, text, text, text[], boolean) from public, anon, authenticated;
grant execute on function public.plan_save_staff(text, text, text, text, text, text[], boolean) to authenticated;

create or replace function public.plan_set_staff_pin(p_bu text, p_email text, p_pin text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform public.plan_assert_editor(p_bu);
  if p_pin is null or p_pin !~ '^[0-9]{6}$' then raise exception 'รหัสพนักงานต้องเป็นตัวเลข 6 หลัก'; end if;
  if not exists (select 1 from public.lab_staff where email = v_email and bu = p_bu) then
    raise exception 'ไม่พบเจ้าหน้าที่ใน %', p_bu;
  end if;
  perform public.lab_staff_ensure_account(v_email, p_pin);
  perform public.admin_log('ตั้งรหัสพนักงาน', v_email, 'เปลี่ยนรหัสเข้าระบบ (ไม่บันทึกตัวรหัส) (จากหน้า Planning)');
end $$;
revoke all on function public.plan_set_staff_pin(text, text, text) from public, anon, authenticated;
grant execute on function public.plan_set_staff_pin(text, text, text) to authenticated;
