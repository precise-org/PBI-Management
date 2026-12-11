-- ProcessCap — migration 8: Admin page (/admin/) — Role/Permission ที่ผู้ใช้กำหนดเอง, รายชื่อ
-- เจ้าหน้าที่ LAB (เข้าด้วยอีเมลอย่างเดียว) และประวัติการแก้ไข (audit log)
--
-- เพิ่มอย่างเดียว ไม่แก้/ลบข้อมูลเดิม และรันซ้ำได้ (if not exists / on conflict do nothing)
-- เว็บที่ขึ้นอยู่ตอนนี้ยังใช้ profiles.role ('admin'/'editor') + RLS เดิมเหมือนเดิมทุกประการ —
-- ตารางชุดนี้ยังไม่ได้ไปคุม RLS ของผัง/ข้อมูล LAB จนกว่าจะสลับตอนเปิดใช้หน้า Admin จริง
--
-- สิทธิ์ (perm) ที่โค้ดรองรับ — แยกตาม BU ยกเว้น manage_users ที่เป็นของทั้งระบบ (bu = '*'):
--   org_edit      แก้ผังองค์กร
--   process_edit  แก้ผังกระบวนการ
--   lab_entry     กรอกข้อมูล LAB (อีเมลของบัญชีที่มีสิทธิ์นี้เข้าหน้า LAB ได้ด้วยอีเมลอย่างเดียว)
--   lab_view      ดูข้อมูล LAB
--   manage_users  เข้าหน้า Admin นี้

create extension if not exists pgcrypto;

-- ---------- ชื่อที่แสดง / เปิด-ปิดบัญชี ----------
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists is_active boolean not null default true;

-- ---------- Role / สิทธิ์ ----------
create table if not exists public.app_roles (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.app_role_perms (
  role_id uuid not null references public.app_roles(id) on delete cascade,
  perm    text not null check (perm in ('org_edit','process_edit','lab_entry','lab_view','manage_users')),
  bu      text not null check (bu in ('BU101','BU102','BU103','BU104','*')),
  primary key (role_id, perm, bu),
  check ((perm = 'manage_users') = (bu = '*'))
);

create table if not exists public.app_user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.app_roles(id) on delete cascade,
  primary key (user_id, role_id)
);

-- ---------- เจ้าหน้าที่ LAB (ไม่มีบัญชี/รหัสผ่าน — อีเมลอย่างเดียว) ----------
create table if not exists public.lab_staff (
  email      text primary key check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name       text not null check (length(btrim(name)) > 0),
  bu         text not null default 'BU102' check (bu in ('BU101','BU102','BU103','BU104')),
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- ประวัติการแก้ไข (เพิ่มอย่างเดียว ไม่แก้/ลบ) ----------
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor_email text not null,
  actor_kind  text not null check (actor_kind in ('account','lab_email')),
  category    text not null check (category in ('lab','access')),
  action      text not null,
  target      text,
  detail      text
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);

alter table public.app_roles      enable row level security;
alter table public.app_role_perms enable row level security;
alter table public.app_user_roles enable row level security;
alter table public.lab_staff      enable row level security;
alter table public.audit_log      enable row level security;

-- ---------- ฟังก์ชันตรวจสิทธิ์ ----------
create or replace function public.has_perm(p_perm text, p_bu text default '*')
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.app_user_roles ur
    join public.app_role_perms rp on rp.role_id = ur.role_id
    join public.profiles p on p.user_id = ur.user_id
    where ur.user_id = auth.uid() and p.is_active
      and rp.perm = p_perm and (rp.bu = p_bu or rp.bu = '*')
  );
$$;

-- สิทธิ์ทั้งหมดของผู้ที่เข้าระบบอยู่ (ให้หน้าเว็บใช้ตัดสินว่าจะแสดงอะไร — ตัวกันจริงคือ RLS/RPC)
create or replace function public.my_permissions()
returns table (perm text, bu text) language sql stable security definer set search_path = '' as $$
  select distinct rp.perm, rp.bu
  from public.app_user_roles ur
  join public.app_role_perms rp on rp.role_id = ur.role_id
  join public.profiles p on p.user_id = ur.user_id
  where ur.user_id = auth.uid() and p.is_active;
$$;

create or replace function public.admin_assert_manager()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_perm('manage_users', '*') then
    raise exception 'ไม่มีสิทธิ์จัดการผู้ใช้' using errcode = '42501';
  end if;
end;
$$;

-- ห้ามเหลือ 0 คนที่จัดการผู้ใช้ได้ (กันล็อกตัวเองออกจากหน้า Admin)
create or replace function public.admin_assert_has_manager()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1
    from public.app_user_roles ur
    join public.app_role_perms rp on rp.role_id = ur.role_id and rp.perm = 'manage_users'
    join public.profiles p on p.user_id = ur.user_id and p.is_active
  ) then
    raise exception 'ต้องมีผู้ใช้ที่เปิดใช้งานและมีสิทธิ์ "จัดการผู้ใช้" เหลืออย่างน้อย 1 คน' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.admin_log(p_action text, p_target text, p_detail text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor_email, actor_kind, category, action, target, detail)
  values (coalesce((select email from auth.users where id = auth.uid()), 'unknown'),
          'account', 'access', p_action, p_target, p_detail);
end;
$$;

create or replace function public.admin_perm_label(p_perm text, p_bu text)
returns text language sql immutable set search_path = '' as $$
  select case p_perm
    when 'org_edit' then 'แก้ผังองค์กร' when 'process_edit' then 'แก้ผังกระบวนการ'
    when 'lab_entry' then 'กรอกข้อมูล LAB' when 'lab_view' then 'ดูข้อมูล LAB'
    when 'manage_users' then 'จัดการผู้ใช้' else p_perm end
    || case when p_bu = '*' then '' else ' · ' || p_bu end;
$$;

-- ---------- RPC ของหน้า Admin (ทุกตัวตรวจ manage_users ก่อน) ----------
create or replace function public.admin_list_users()
returns table (user_id uuid, email text, display_name text, is_active boolean,
               last_sign_in_at timestamptz, role_ids uuid[])
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert_manager();
  return query
    select u.id, u.email::text, p.display_name, coalesce(p.is_active, true), u.last_sign_in_at,
           coalesce(array_agg(ur.role_id) filter (where ur.role_id is not null), '{}')
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    left join public.app_user_roles ur on ur.user_id = u.id
    group by u.id, u.email, p.display_name, p.is_active, u.last_sign_in_at
    order by u.email;
end;
$$;

create or replace function public.admin_set_user(p_user uuid, p_display_name text, p_active boolean, p_role_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text; v_old text; v_new text; v_old_active boolean; v_old_name text; v_parts text[] := '{}';
begin
  perform public.admin_assert_manager();
  select email into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'ไม่พบผู้ใช้'; end if;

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
end;
$$;

-- p_perms = [{"perm":"org_edit","bu":"BU101"}, ..., {"perm":"manage_users","bu":"*"}]
create or replace function public.admin_save_role(p_role uuid, p_name text, p_perms jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := p_role; v_old_name text; v_old text[]; v_new text[]; v_add text[]; v_del text[]; v_parts text[] := '{}';
begin
  perform public.admin_assert_manager();
  if p_name is null or length(btrim(p_name)) = 0 then raise exception 'ต้องใส่ชื่อ Role'; end if;

  if v_id is null then
    insert into public.app_roles (name) values (btrim(p_name)) returning id into v_id;
    v_old := '{}';
  else
    select name into v_old_name from public.app_roles where id = v_id;
    if v_old_name is null then raise exception 'ไม่พบ Role'; end if;
    select coalesce(array_agg(public.admin_perm_label(perm, bu)), '{}') into v_old from public.app_role_perms where role_id = v_id;
    update public.app_roles set name = btrim(p_name) where id = v_id;
  end if;

  delete from public.app_role_perms where role_id = v_id;
  insert into public.app_role_perms (role_id, perm, bu)
    select v_id, x->>'perm', x->>'bu' from jsonb_array_elements(coalesce(p_perms, '[]'::jsonb)) as x
    on conflict do nothing;

  perform public.admin_assert_has_manager();

  select coalesce(array_agg(public.admin_perm_label(perm, bu)), '{}') into v_new from public.app_role_perms where role_id = v_id;
  select coalesce(array_agg(x), '{}') into v_add from unnest(v_new) x where not (x = any(v_old));
  select coalesce(array_agg(x), '{}') into v_del from unnest(v_old) x where not (x = any(v_new));
  if v_old_name is not null and v_old_name <> btrim(p_name) then
    v_parts := v_parts || ('ชื่อ: ' || v_old_name || ' → ' || btrim(p_name));
  end if;
  if array_length(v_add, 1) > 0 then v_parts := v_parts || ('+ ' || array_to_string(v_add, ', + ')); end if;
  if array_length(v_del, 1) > 0 then v_parts := v_parts || ('− ' || array_to_string(v_del, ', − ')); end if;
  if p_role is null then
    perform public.admin_log('สร้าง Role', btrim(p_name), nullif(array_to_string(v_parts, ' · '), ''));
  elsif array_length(v_parts, 1) > 0 then
    perform public.admin_log('แก้ไข Role', btrim(p_name), array_to_string(v_parts, ' · '));
  end if;
  return v_id;
end;
$$;

create or replace function public.admin_delete_role(p_role uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  perform public.admin_assert_manager();
  select name into v_name from public.app_roles where id = p_role;
  if v_name is null then raise exception 'ไม่พบ Role'; end if;
  delete from public.app_roles where id = p_role;
  perform public.admin_assert_has_manager();
  perform public.admin_log('ลบ Role', v_name, null);
end;
$$;

-- p_old_email = null → เพิ่มใหม่, ไม่ null → แก้แถวเดิม (เปลี่ยนอีเมลได้)
create or replace function public.admin_save_lab_staff(p_old_email text, p_email text, p_name text, p_bu text, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email)); v_old public.lab_staff%rowtype; v_parts text[] := '{}';
begin
  perform public.admin_assert_manager();
  if p_old_email is null then
    if exists (select 1 from public.lab_staff where email = v_email) then
      raise exception 'มีอีเมลนี้ในรายชื่อแล้ว';
    end if;
    insert into public.lab_staff (email, name, bu, is_active)
    values (v_email, btrim(p_name), coalesce(p_bu, 'BU102'), coalesce(p_active, true));
    perform public.admin_log('เพิ่มเจ้าหน้าที่ LAB', v_email, btrim(p_name) || ' · ' || coalesce(p_bu, 'BU102'));
  else
    select * into v_old from public.lab_staff where email = lower(btrim(p_old_email));
    if v_old.email is null then raise exception 'ไม่พบเจ้าหน้าที่'; end if;
    if v_email <> v_old.email and exists (select 1 from public.lab_staff where email = v_email) then
      raise exception 'มีอีเมลนี้ในรายชื่อแล้ว';
    end if;
    update public.lab_staff
       set email = v_email, name = btrim(p_name), bu = coalesce(p_bu, v_old.bu),
           is_active = coalesce(p_active, v_old.is_active), updated_at = now()
     where email = v_old.email;
    if v_email <> v_old.email then v_parts := v_parts || ('อีเมล: ' || v_old.email || ' → ' || v_email); end if;
    if btrim(p_name) <> v_old.name then v_parts := v_parts || ('ชื่อ: ' || v_old.name || ' → ' || btrim(p_name)); end if;
    if coalesce(p_bu, v_old.bu) <> v_old.bu then v_parts := v_parts || ('BU: ' || v_old.bu || ' → ' || p_bu); end if;
    if coalesce(p_active, v_old.is_active) <> v_old.is_active then
      v_parts := v_parts || case when p_active then 'เปิดใช้งาน' else 'ปิดใช้งาน' end;
    end if;
    if array_length(v_parts, 1) > 0 then
      perform public.admin_log('แก้ไขเจ้าหน้าที่ LAB', v_email, array_to_string(v_parts, ' · '));
    end if;
  end if;
end;
$$;

-- ---------- RLS: อ่านได้เฉพาะผู้จัดการผู้ใช้ — เขียนผ่าน RPC ข้างบนเท่านั้น (ไม่มี write policy) ----------
drop policy if exists app_roles_read on public.app_roles;
create policy app_roles_read on public.app_roles for select to authenticated using (public.has_perm('manage_users', '*'));
drop policy if exists app_role_perms_read on public.app_role_perms;
create policy app_role_perms_read on public.app_role_perms for select to authenticated using (public.has_perm('manage_users', '*'));
drop policy if exists app_user_roles_read on public.app_user_roles;
create policy app_user_roles_read on public.app_user_roles for select to authenticated using (public.has_perm('manage_users', '*'));
drop policy if exists lab_staff_read on public.lab_staff;
create policy lab_staff_read on public.lab_staff for select to authenticated using (public.has_perm('manage_users', '*'));
drop policy if exists audit_log_read on public.audit_log;
create policy audit_log_read on public.audit_log for select to authenticated using (public.has_perm('manage_users', '*'));

revoke all on function public.has_perm(text, text) from public;
revoke all on function public.my_permissions() from public;
revoke all on function public.admin_assert_manager() from public;
revoke all on function public.admin_assert_has_manager() from public;
revoke all on function public.admin_log(text, text, text) from public;
revoke all on function public.admin_list_users() from public;
revoke all on function public.admin_set_user(uuid, text, boolean, uuid[]) from public;
revoke all on function public.admin_save_role(uuid, text, jsonb) from public;
revoke all on function public.admin_delete_role(uuid) from public;
revoke all on function public.admin_save_lab_staff(text, text, text, text, boolean) from public;
-- Supabase ให้สิทธิ์ execute กับ anon/authenticated อัตโนมัติ (default privileges) — revoke from public อย่างเดียวไม่พอ
revoke all on function public.admin_log(text, text, text) from anon, authenticated;
revoke all on function public.admin_assert_manager() from anon, authenticated;
revoke all on function public.admin_assert_has_manager() from anon, authenticated;
revoke all on function public.admin_perm_label(text, text) from public, anon, authenticated;
revoke all on function public.admin_list_users() from anon;
revoke all on function public.admin_set_user(uuid, text, boolean, uuid[]) from anon;
revoke all on function public.admin_save_role(uuid, text, jsonb) from anon;
revoke all on function public.admin_delete_role(uuid) from anon;
revoke all on function public.admin_save_lab_staff(text, text, text, text, boolean) from anon;
grant execute on function public.has_perm(text, text) to authenticated;
grant execute on function public.my_permissions() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_user(uuid, text, boolean, uuid[]) to authenticated;
grant execute on function public.admin_save_role(uuid, text, jsonb) to authenticated;
grant execute on function public.admin_delete_role(uuid) to authenticated;
grant execute on function public.admin_save_lab_staff(text, text, text, text, boolean) to authenticated;

-- ---------- ตั้งต้น: Role จาก profiles.role เดิม (ทำครั้งแรกครั้งเดียว — มี Role อยู่แล้วจะข้าม) ----------
do $$
declare v_admin uuid; v_editor uuid; v_mgmt uuid;
begin
  if exists (select 1 from public.app_roles) then return; end if;
  insert into public.app_roles (name) values ('Admin') returning id into v_admin;
  insert into public.app_roles (name) values ('Editor') returning id into v_editor;
  insert into public.app_roles (name) values ('Management') returning id into v_mgmt;

  insert into public.app_role_perms (role_id, perm, bu)
    select v_admin, p, b from unnest(array['org_edit','process_edit']) p, unnest(array['BU101','BU102','BU103','BU104']) b;
  insert into public.app_role_perms (role_id, perm, bu) values
    (v_admin, 'lab_entry', 'BU102'), (v_admin, 'lab_view', 'BU102'), (v_admin, 'manage_users', '*');
  insert into public.app_role_perms (role_id, perm, bu)
    select v_editor, p, b from unnest(array['org_edit','process_edit']) p, unnest(array['BU101','BU102','BU103','BU104']) b;
  insert into public.app_role_perms (role_id, perm, bu) values (v_mgmt, 'lab_view', 'BU102');

  insert into public.app_user_roles (user_id, role_id)
    select user_id, case role when 'admin' then v_admin else v_editor end
    from public.profiles where role in ('admin', 'editor');
end;
$$;
