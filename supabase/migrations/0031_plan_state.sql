-- 0031_plan_state.sql — เก็บแผนการผลิต (หน้า BU102/planning.html) ใน Supabase ให้ทุกคนเห็นชุดเดียวกัน
-- (Session Planning เขียน+รัน, ผู้ใช้อนุมัติเลข 0031 เมื่อ 2026-11-05)
--
-- * plan_state         : 1 แถวต่อ BU — data = input ของเครื่องคำนวณ (S ใน planning.js: M, g, batches, staff)
--                        ผลคำนวณไม่เก็บ (คำนวณสดในเบราว์เซอร์), version ใช้กันบันทึกทับกัน
-- * plan_state_history : สำเนาทุกครั้งที่บันทึก เก็บ 30 เวอร์ชันล่าสุดต่อ BU (ไว้ย้อนกลับ)
-- * อ่าน  = บัญชีที่เข้าระบบทุกคน (plan_state_get)
-- * เขียน = has_perm('plan_edit', bu) (plan_state_save) — หน้าเว็บบันทึกอัตโนมัติ จึงไม่เขียน audit_log ทุกครั้ง (ประวัติอยู่ใน plan_state_history)
-- ตารางทั้งสองเปิด RLS และไม่ grant ให้ role ใด — เข้าถึงผ่าน RPC เท่านั้น

create table if not exists public.plan_state (
  bu          text primary key,
  data        jsonb not null,
  version     integer not null default 1,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  updated_name text
);

create table if not exists public.plan_state_history (
  id          bigserial primary key,
  bu          text not null,
  version     integer not null,
  data        jsonb not null,
  saved_at    timestamptz not null default now(),
  saved_by    uuid,
  saved_name  text
);
create index if not exists plan_state_history_bu_idx on public.plan_state_history (bu, version desc);

alter table public.plan_state enable row level security;
alter table public.plan_state_history enable row level security;
revoke all on table public.plan_state from public, anon, authenticated;
revoke all on table public.plan_state_history from public, anon, authenticated;
revoke all on sequence public.plan_state_history_id_seq from public, anon, authenticated;

-- ชื่อผู้บันทึก (ชื่อแสดงใน profiles ไม่มีก็ใช้อีเมล)
create or replace function public.plan_actor_name()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(p.display_name), ''), u.email, '-')
    from auth.users u left join public.profiles p on p.user_id = u.id
   where u.id = auth.uid();
$$;
revoke all on function public.plan_actor_name() from public, anon, authenticated;

-- อ่านแผน: คืน null ใน data ถ้ายังไม่เคยบันทึก
create or replace function public.plan_state_get(p_bu text)
returns table (data jsonb, version integer, updated_at timestamptz, updated_name text, can_edit boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'ต้องเข้าสู่ระบบก่อนดูแผนการผลิต' using errcode = '42501';
  end if;
  return query
    select s.data, coalesce(s.version, 0), s.updated_at, s.updated_name, public.has_perm('plan_edit', p_bu)
      from (select 1) one
      left join public.plan_state s on s.bu = p_bu;
end $$;
revoke all on function public.plan_state_get(text) from public, anon, authenticated;
grant execute on function public.plan_state_get(text) to authenticated;

-- บันทึกแผน: p_version = เวอร์ชันที่หน้าเว็บโหลดมา (0 = ยังไม่มีแถว)
-- ถ้าในฐานข้อมูลเปลี่ยนไปแล้ว (มีคนอื่นบันทึกก่อน) → error 'plan_conflict' (errcode 40001) ไม่เขียนทับ
create or replace function public.plan_state_save(p_bu text, p_data jsonb, p_version integer)
returns table (version integer, updated_at timestamptz, updated_name text)
language plpgsql security definer set search_path = '' as $$
declare
  v_cur  integer;
  v_new  integer;
  v_name text := public.plan_actor_name();
  v_now  timestamptz := now();
begin
  if p_bu is null or not public.has_perm('plan_edit', p_bu) then
    raise exception 'ไม่มีสิทธิ์แก้แผนการผลิตของ %', coalesce(p_bu, '-') using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object'
     or not (p_data ? 'M' and p_data ? 'batches' and p_data ? 'staff') then
    raise exception 'ข้อมูลแผนไม่ถูกต้อง';
  end if;
  if pg_column_size(p_data) > 1048576 then
    raise exception 'ข้อมูลแผนใหญ่เกิน 1 MB';
  end if;

  perform pg_advisory_xact_lock(hashtext('plan_state:' || p_bu));
  select s.version into v_cur from public.plan_state s where s.bu = p_bu;
  if coalesce(v_cur, 0) <> coalesce(p_version, 0) then
    raise exception 'plan_conflict' using errcode = '40001',
      detail = format('มีผู้อื่นบันทึกแผนไปแล้ว (เวอร์ชัน %s)', coalesce(v_cur, 0));
  end if;

  v_new := coalesce(v_cur, 0) + 1;
  insert into public.plan_state as s (bu, data, version, updated_at, updated_by, updated_name)
    values (p_bu, p_data, v_new, v_now, auth.uid(), v_name)
  on conflict (bu) do update
    set data = excluded.data, version = excluded.version, updated_at = excluded.updated_at,
        updated_by = excluded.updated_by, updated_name = excluded.updated_name;

  insert into public.plan_state_history (bu, version, data, saved_at, saved_by, saved_name)
    values (p_bu, v_new, p_data, v_now, auth.uid(), v_name);
  delete from public.plan_state_history h
   where h.bu = p_bu and h.version <= v_new - 30;

  return query select v_new, v_now, v_name;
end $$;
revoke all on function public.plan_state_save(text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.plan_state_save(text, jsonb, integer) to authenticated;
