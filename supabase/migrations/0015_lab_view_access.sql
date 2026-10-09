-- 0015_lab_view_access.sql — บัญชีที่มีสิทธิ์ "ดูข้อมูล LAB" (lab_view) เข้าหน้า /lab/ ได้แบบดูอย่างเดียว
-- เดิม lab_check_email รับเฉพาะ lab_entry/รายชื่อเจ้าหน้าที่ → บัญชี lab_view เห็นลิงก์แต่เข้าไม่ได้
-- RPC เขียนทุกตัว (lab_create_lot/lab_move_step/…) ยังใช้ lab_resolve_email (lab_entry/เจ้าหน้าที่เท่านั้น) — ไม่แตะ
-- เพิ่ม/แทนที่ฟังก์ชันอย่างเดียว รันซ้ำได้

create or replace function public.lab_viewer_name(p_email text, p_bu text)
returns text language sql stable security definer set search_path = '' as $$
  select (select coalesce(nullif(btrim(p.display_name), ''), u.email)
            from auth.users u
            join public.profiles p on p.user_id = u.id and coalesce(p.is_active, true)
           where lower(u.email) = lower(btrim(p_email))
             and exists (select 1 from public.app_user_roles ur
                           join public.app_role_perms rp on rp.role_id = ur.role_id
                          where ur.user_id = u.id and rp.perm in ('lab_view', 'lab_entry') and rp.bu in (p_bu, '*'))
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
revoke all on function public.lab_check_email(text, text) from public;
grant execute on function public.lab_check_email(text, text) to anon, authenticated;
